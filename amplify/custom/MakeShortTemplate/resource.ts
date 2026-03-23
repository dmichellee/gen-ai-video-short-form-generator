import { Code, Function, Runtime, LayerVersion } from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib/core';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';
import { IVpc, ISecurityGroup, SubnetSelection } from 'aws-cdk-lib/aws-ec2';

type MakeShortTemplateProps = {
  dbSecretArn: string,
  dbUtilsLayer: LayerVersion,
  vpc: IVpc,
  securityGroups: ISecurityGroup[],
  vpcSubnets: SubnetSelection,
};

export class MakeShortTemplate extends Construct {
  public readonly handler: Function;
  constructor(scope: Construct, id: string, props: MakeShortTemplateProps) {
    super(scope, id);

    // cdk consturct to create lambda function
    this.handler = new Function(this, 'MakeShortTemplate', {
      runtime: Runtime.PYTHON_3_12,
      code: Code.fromAsset('amplify/custom/lambda-functions/make-short-template'),
      handler: 'lambda_function.lambda_handler',
      timeout: Duration.seconds(60),
      environment: {
        DB_SECRET_ARN: props.dbSecretArn,
      },
      layers: [props.dbUtilsLayer],
      vpc: props.vpc,
      securityGroups: props.securityGroups,
      vpcSubnets: props.vpcSubnets,
    });
    this.handler.addToRolePolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ['secretsmanager:GetSecretValue'],
        resources: [props.dbSecretArn],
      })
    );
  
    
  }
}
