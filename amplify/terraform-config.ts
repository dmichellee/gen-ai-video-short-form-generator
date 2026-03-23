// These values come from `terraform output -json` after running terraform apply.
// Update them after deploying the Terraform infrastructure.
export const terraformConfig = {
  dbSecretArn: 'PLACEHOLDER_DB_SECRET_ARN',
  vpcId: 'PLACEHOLDER_VPC_ID',
  privateSubnetIds: ['PLACEHOLDER_SUBNET_1', 'PLACEHOLDER_SUBNET_2'],
  lambdaSecurityGroupId: 'PLACEHOLDER_SG_ID',
};
