import { Code, LayerVersion, Runtime } from 'aws-cdk-lib/aws-lambda';
import { Construct } from 'constructs';

export class DbUtilsLayer extends Construct {
  public readonly layer: LayerVersion;
  constructor(scope: Construct, id: string) {
    super(scope, id);
    this.layer = new LayerVersion(this, 'DbUtilsLayer', {
      code: Code.fromAsset('amplify/custom/lambda-layers/db-utils'),
      compatibleRuntimes: [Runtime.PYTHON_3_12],
      description: 'Shared database utilities for Aurora PostgreSQL',
    });
  }
}
