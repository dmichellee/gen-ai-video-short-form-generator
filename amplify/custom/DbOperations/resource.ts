import { Code, Function, Runtime, LayerVersion } from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib/core';
import { IVpc, ISecurityGroup, SubnetSelection } from 'aws-cdk-lib/aws-ec2';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';

type DbOperationsProps = {
  dbSecretArn: string;
  dbUtilsLayer: LayerVersion;
  vpc: IVpc;
  securityGroups: ISecurityGroup[];
  vpcSubnets: SubnetSelection;
};

export class DbOperations extends Construct {
  public readonly handler: Function;
  constructor(scope: Construct, id: string, props: DbOperationsProps) {
    super(scope, id);
    this.handler = new Function(this, 'DbOperations', {
      runtime: Runtime.PYTHON_3_12,
      code: Code.fromAsset('amplify/custom/lambda-functions/db-operations'),
      handler: 'lambda_function.lambda_handler',
      timeout: Duration.seconds(30),
      layers: [props.dbUtilsLayer],
      vpc: props.vpc,
      securityGroups: props.securityGroups,
      vpcSubnets: props.vpcSubnets,
      environment: { DB_SECRET_ARN: props.dbSecretArn },
    });
    this.handler.addToRolePolicy(new PolicyStatement({
      effect: Effect.ALLOW,
      actions: ['secretsmanager:GetSecretValue'],
      resources: [props.dbSecretArn],
    }));
  }
}
