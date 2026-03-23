import { Construct } from 'constructs';
import * as lambda from 'aws-cdk-lib/aws-lambda';
import * as iam from 'aws-cdk-lib/aws-iam';
import { IBucket } from 'aws-cdk-lib/aws-s3';
import { Duration } from 'aws-cdk-lib/core';
import { IVpc, ISecurityGroup, SubnetSelection } from 'aws-cdk-lib/aws-ec2';

type UnifiedReasoningProps = {
  bucket: IBucket;
  dbSecretArn: string;
  dbUtilsLayer: lambda.LayerVersion;
  vpc: IVpc;
  securityGroups: ISecurityGroup[];
  vpcSubnets: SubnetSelection;
};

export class UnifiedReasoning extends Construct {
  public readonly handler: lambda.Function;

  constructor(scope: Construct, id: string, props: UnifiedReasoningProps) {
    super(scope, id);

    // Create Lambda function
    this.handler = new lambda.Function(this, 'UnifiedReasoningFunction', {
      runtime: lambda.Runtime.PYTHON_3_12,
      handler: 'lambda_function.lambda_handler',
      code: lambda.Code.fromAsset('amplify/custom/lambda-functions/unified-reasoning'),
      timeout: Duration.minutes(15),
      memorySize: 1024,
      environment: {
        BUCKET_NAME: props.bucket.bucketName,
        DB_SECRET_ARN: props.dbSecretArn,
      },
      layers: [props.dbUtilsLayer],
      vpc: props.vpc,
      securityGroups: props.securityGroups,
      vpcSubnets: props.vpcSubnets,
    });

    // Add permissions
    props.bucket.grantReadWrite(this.handler);

    // Add Bedrock permissions
    this.handler.addToRolePolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: [
        'bedrock:InvokeModel',
        'bedrock:InvokeModelWithResponseStream',
        'bedrock:Converse'
      ],
      resources: ['*']
    }));

    // Add Secrets Manager permissions
    this.handler.addToRolePolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['secretsmanager:GetSecretValue'],
      resources: [props.dbSecretArn]
    }));
  }
}
