import { LambdaClient, InvokeCommand } from "@aws-sdk/client-lambda";

const lambdaClient = new LambdaClient();

export const handler = async (event: any) => {
  const functionName = process.env.CRUD_RESOLVER_FUNCTION_NAME;

  const command = new InvokeCommand({
    FunctionName: functionName,
    Payload: JSON.stringify({
      fieldName: event.info?.fieldName || event.fieldName,
      arguments: event.arguments,
      identity: event.identity,
    }),
  });

  const response = await lambdaClient.send(command);
  const resultStr = new TextDecoder().decode(response.Payload);
  return JSON.parse(resultStr);
};
