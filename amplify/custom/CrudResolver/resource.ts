import { Code, Function, Runtime, LayerVersion } from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';
import { Duration } from 'aws-cdk-lib/core';
import { IVpc, ISecurityGroup, SubnetSelection } from 'aws-cdk-lib/aws-ec2';
import { Effect, PolicyStatement } from 'aws-cdk-lib/aws-iam';

type CrudResolverProps = {
  dbSecretArn: string;
  dbUtilsLayer: LayerVersion;
  vpc: IVpc;
  securityGroups: ISecurityGroup[];
  vpcSubnets: SubnetSelection;
};

export class CrudResolver extends Construct {
  public readonly handler: Function;
  constructor(scope: Construct, id: string, props: CrudResolverProps) {
    super(scope, id);
    this.handler = new Function(this, 'CrudResolver', {
      runtime: Runtime.PYTHON_3_12,
      code: Code.fromAsset('amplify/custom/lambda-functions/crud-resolver'),
      handler: 'lambda_function.lambda_handler',
      timeout: Duration.seconds(30),
      memorySize: 256,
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
