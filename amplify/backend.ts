import { defineBackend } from '@aws-amplify/backend';
import { auth } from './auth/resource';
import { storage } from './storage/resource';
import { data, generateShortFunction, crudResolverFunction } from './data/resource'
import { GenerateShortStateMachine, VideoUploadStateMachine, UnifiedReasoningStateMachine, DbUtilsLayer, DbOperations, CrudResolver } from './custom/resource';
import { BucketDeployment, Source } from 'aws-cdk-lib/aws-s3-deployment';
import { CfnBucket } from 'aws-cdk-lib/aws-s3';
import { EventBus, CfnRule } from 'aws-cdk-lib/aws-events'
import { Effect, PolicyDocument, PolicyStatement, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { Stack } from 'aws-cdk-lib/core';
import { Vpc, SecurityGroup, Subnet } from 'aws-cdk-lib/aws-ec2';
import { terraformConfig } from './terraform-config';

// Define base infrastructure
const backend = defineBackend({
  auth,
  storage,
  data,
  generateShortFunction,
  crudResolverFunction,
});

// Configure base resources
const s3Bucket = backend.storage.resources.bucket;
const cfnBucket = s3Bucket.node.defaultChild as CfnBucket;
cfnBucket.accelerateConfiguration = {
  accelerationStatus: "Enabled" 
};
cfnBucket.notificationConfiguration = {
  eventBridgeConfiguration: {
    eventBridgeEnabled: true,
  },
}

// Deploy assets
new BucketDeployment(Stack.of(s3Bucket), "UploadBackgroundImage", {
  sources: [Source.asset("./amplify/assets")],
  destinationBucket: s3Bucket,
  destinationKeyPrefix: "assets"
});

// Reference Terraform-created VPC resources
const customStack = backend.createStack("CustomResourcesStack");

const vpc = Vpc.fromVpcAttributes(customStack, 'TerraformVpc', {
  vpcId: terraformConfig.vpcId,
  availabilityZones: ['us-west-2a', 'us-west-2b'],
  privateSubnetIds: terraformConfig.privateSubnetIds,
});

const lambdaSecurityGroup = SecurityGroup.fromSecurityGroupId(
  customStack,
  'LambdaSecurityGroup',
  terraformConfig.lambdaSecurityGroupId
);

const vpcSubnets = {
  subnets: terraformConfig.privateSubnetIds.map((subnetId, index) =>
    Subnet.fromSubnetId(customStack, `PrivateSubnet${index}`, subnetId)
  ),
};

// Create shared DB utilities layer
const dbUtilsLayerConstruct = new DbUtilsLayer(customStack, 'DbUtilsLayer');
const dbUtilsLayer = dbUtilsLayerConstruct.layer;

// Create DB operations Lambda for Step Functions
const dbOperationsConstruct = new DbOperations(customStack, 'DbOperations', {
  dbSecretArn: terraformConfig.dbSecretArn,
  dbUtilsLayer: dbUtilsLayer,
  vpc: vpc,
  securityGroups: [lambdaSecurityGroup],
  vpcSubnets: vpcSubnets,
});

// Create CRUD resolver Lambda for AppSync custom operations
const crudResolverConstruct = new CrudResolver(customStack, 'CrudResolver', {
  dbSecretArn: terraformConfig.dbSecretArn,
  dbUtilsLayer: dbUtilsLayer,
  vpc: vpc,
  securityGroups: [lambdaSecurityGroup],
  vpcSubnets: vpcSubnets,
});

// Common database props for constructs
const dbProps = {
  dbSecretArn: terraformConfig.dbSecretArn,
  dbUtilsLayer: dbUtilsLayer,
  vpc: vpc,
  securityGroups: [lambdaSecurityGroup],
  vpcSubnets: vpcSubnets,
};

// Create EventBridge resources first
const eventStack = backend.createStack("EventBridgeStack");
const eventBus = EventBus.fromEventBusName(eventStack, "EventBus", "default");

// Create UnifiedReasoning Step Function first
const unifiedReasoningStack = backend.createStack("UnifiedReasoningStack");
const unifiedReasoningStateMachine = new UnifiedReasoningStateMachine(
  unifiedReasoningStack,
  "UnifiedReasoningStateMachine",
  {
    bucket: s3Bucket,
    ...dbProps,
    dbOperationsLambda: dbOperationsConstruct.handler,
  }
);

// Set environment variable for UnifiedReasoning state machine ARN
process.env.UNIFIED_REASONING_STATE_MACHINE = unifiedReasoningStateMachine.stateMachine.stateMachineArn;

// Add EventBridge data source after all stacks are created
backend.data.addEventBridgeDataSource("EventBridgeDataSource", eventBus);

const eventBusRole = new Role(eventStack, "AppSyncInvokeRole", {
  assumedBy: new ServicePrincipal("events.amazonaws.com"),
  inlinePolicies: {
    AppSyncPolicy: new PolicyDocument({
      statements: [
        new PolicyStatement({
          effect: Effect.ALLOW,
          actions: ["appsync:GraphQL"],
          resources: [`${backend.data.resources.graphqlApi.arn}/types/Mutation/*`],
        }),
      ],
    }),
  },
});

// Configure EventBridge rule
new CfnRule(eventStack, "AppSyncRule", {
  eventBusName: eventBus.eventBusName,
  eventPattern: {
    ["detail-type"]: ["StageChanged"],
  },
  targets: [
    {
      arn: backend.data.resources.cfnResources.cfnGraphqlApi.attrGraphQlEndpointArn,
      id: "stageChangeReceiver",
      roleArn: eventBusRole.roleArn,
      appSyncParameters: {
        graphQlOperation: `
        mutation Publish($videoId: String!, $stage: Int!) {
          publish(videoId: $videoId, stage: $stage) {
            videoId
            stage
          }
        }`,
      },
      inputTransformer: {
        inputPathsMap: {
          videoId: "$.detail.videoId",
          stage: "$.detail.stage",
        },
        inputTemplate: `{"videoId": "<videoId>", "stage": <stage>}`,
      },  
    },
  ],
});

// Configure video upload handling
const stepfunctionStack = backend.createStack("StepFunctionStack");
const videoUploadStateMachine = new VideoUploadStateMachine(
  stepfunctionStack,
  "VideoUploadStateMachine",
  {
    bucket: s3Bucket,
    ...dbProps,
    dbOperationsLambda: dbOperationsConstruct.handler,
  }
);

s3Bucket.grantReadWrite(videoUploadStateMachine.stateMachine);

const videoUploadStateMachineRole = new Role(stepfunctionStack, "VideoUploadStateMachineExecuteRole", {
  assumedBy: new ServicePrincipal("events.amazonaws.com"),
  inlinePolicies: {
    StateMachineExecutePolicy: new PolicyDocument({
      statements: [
        new PolicyStatement({
          effect: Effect.ALLOW,
          actions: ["states:StartExecution"],
          resources: ["*"],
        }),
      ],
    }),
  },
});

new CfnRule(
  stepfunctionStack,
  "VideoUploadStateMachineRule",
  {
    eventPattern: {
      source: ["aws.s3"],
      ["detail-type"]: ["Object Created"],
      detail: {
        bucket: {
          name: [s3Bucket.bucketName],
        },
        object: {
          key: [{ prefix: "*/" }, { suffix: "RAW.mp4" }],
        },
      },
    },
    targets: [
      {
        arn: videoUploadStateMachine.stateMachine.stateMachineArn,
        id: "videoUploadStateMachine",
        roleArn: videoUploadStateMachineRole.roleArn,
      },
    ],
  }
);

// generate short video
const generateShortStack = backend.generateShortFunction.stack;
const generateShortStateMachine = new GenerateShortStateMachine(
  generateShortStack,
  "GenerateShortStateMachine",
  {
    bucket: s3Bucket,
    ...dbProps,
  }
)

const generateShortFunc = backend.generateShortFunction.resources;

generateShortFunc.lambda.addToRolePolicy(
    new PolicyStatement({
      effect: Effect.ALLOW,
      actions: ["states:StartExecution"],
      resources: ["*"],
    }),
)

generateShortFunc.cfnResources.cfnFunction.environment = {
  variables: {
    STATE_MACHINE: generateShortStateMachine.stateMachine.stateMachineArn,
    BUCKET_NAME: s3Bucket.bucketName,
  }
}

// Wire the CRUD resolver proxy function to invoke the actual Python Lambda
const crudResolverFunc = backend.crudResolverFunction.resources;

crudResolverFunc.lambda.addToRolePolicy(
  new PolicyStatement({
    effect: Effect.ALLOW,
    actions: ["lambda:InvokeFunction"],
    resources: [crudResolverConstruct.handler.functionArn],
  })
);

crudResolverFunc.cfnResources.cfnFunction.environment = {
  variables: {
    CRUD_RESOLVER_FUNCTION_NAME: crudResolverConstruct.handler.functionName,
  }
};
