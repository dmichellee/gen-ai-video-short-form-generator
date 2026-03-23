import { Code, Function, Runtime, LayerVersion } from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';
import { IBucket } from 'aws-cdk-lib/aws-s3';
import { Duration } from 'aws-cdk-lib/core';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { IVpc, ISecurityGroup, SubnetSelection } from 'aws-cdk-lib/aws-ec2';

type ExtractTopicsProps = {
  bucket: IBucket,
  dbSecretArn: string,
  dbUtilsLayer: LayerVersion,
  vpc: IVpc,
  securityGroups: ISecurityGroup[],
  vpcSubnets: SubnetSelection,
};

export class ExtractTopics extends Construct {
  public readonly handler: Function;
  constructor(scope: Construct, id: string, props: ExtractTopicsProps) {
    super(scope, id);

    // cdk consturct to create lambda function
    this.handler = new Function(this, 'ExtractTopicsBedrock', {
      runtime: Runtime.PYTHON_3_12,
      code: Code.fromAsset('amplify/custom/lambda-functions/extract-topics-bedrock'),
      handler: 'lambda_function.lambda_handler',
      environment: {
        BUCKET_NAME: props.bucket.bucketName,
        DB_SECRET_ARN: props.dbSecretArn,
      },
      timeout: Duration.seconds(600),
      memorySize: 512,
      layers: [props.dbUtilsLayer],
      vpc: props.vpc,
      securityGroups: props.securityGroups,
      vpcSubnets: props.vpcSubnets,
    });

    props.bucket.grantReadWrite(this.handler);
    this.handler.addToRolePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        resources: ["*"],
        actions: [
          "bedrock:InvokeModel",
        ],
      })
    );
    this.handler.addToRolePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['secretsmanager:GetSecretValue'],
        resources: [props.dbSecretArn],
      })
    );
  
  }
}
