import { Duration } from 'aws-cdk-lib/core';
import { IBucket } from 'aws-cdk-lib/aws-s3';
import { Code, Function, Runtime, LayerVersion } from 'aws-cdk-lib/aws-lambda';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { IVpc, ISecurityGroup, SubnetSelection } from 'aws-cdk-lib/aws-ec2';

type DetectShotChangesProps = {
  bucket: IBucket;
  dbSecretArn: string;
  dbUtilsLayer: LayerVersion;
  vpc: IVpc;
  securityGroups: ISecurityGroup[];
  vpcSubnets: SubnetSelection;
};

export class DetectShotChanges extends Construct {
  public readonly handler: Function;

  constructor(scope: Construct, id: string, props: DetectShotChangesProps) {
    super(scope, id);

    this.handler = new Function(this, 'DetectShotChanges', {
      code: Code.fromAsset('amplify/custom/lambda-functions/detect-shot-changes'),
      handler: 'lambda_function.lambda_handler',
      runtime: Runtime.PYTHON_3_12,
      timeout: Duration.minutes(15),
      environment: {
        DB_SECRET_ARN: props.dbSecretArn,
      },
      memorySize: 1024,
      layers: [props.dbUtilsLayer],
      vpc: props.vpc,
      securityGroups: props.securityGroups,
      vpcSubnets: props.vpcSubnets,
    });

    // Grant permissions to access S3
    props.bucket.grantRead(this.handler);

    // Add permissions for Rekognition
    this.handler.addToRolePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          'rekognition:StartSegmentDetection',
          'rekognition:GetSegmentDetection'
        ],
        resources: ['*'],
      })
    );

    // Add Secrets Manager permissions
    this.handler.addToRolePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['secretsmanager:GetSecretValue'],
        resources: [props.dbSecretArn],
      })
    );
  }
}
