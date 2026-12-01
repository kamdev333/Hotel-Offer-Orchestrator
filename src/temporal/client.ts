import { Client, Connection } from '@temporalio/client';

export async function createTemporalClient(address: string, namespace: string) {
  const connection = await Connection.connect({ address });
  const client = new Client({ connection, namespace });
  return { client, connection };
}
