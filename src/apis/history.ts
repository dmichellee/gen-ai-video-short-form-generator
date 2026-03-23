import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

export const client = generateClient<Schema>({authMode: 'userPool'});

export type History = {
  id: string;
  videoName: string;
  modelID: string;
  shortified: boolean;
  stage: number;
  numberOfVideos: number;
  theme: string;
  videoLength: number;
  owner?: string | null;
  createdAt: string;
  updatedAt?: string | null;
};

export const enum STAGE {
  START,
  UPLOADED,
  TRANSCRIBED,
  HIGHLIGHTED,
  SHORTIFIED
};

export const stageToString = ["Uploaded", "Transcribed", "Highlighting", "Shortifying", "Done"]

export const fetchHistory = async () => {
  const { data: histories } = await client.queries.listHistories();
  return (histories ?? []) as unknown as History[];
};

export const createHistory = async (
  videoName: string, 
  modelID: string, 
  numberOfVideos: number = 1,
  theme: string = "general",
  videoLength: number = 60
) => {
  const { data: newHistory } = await client.mutations.createHistory({ 
    videoName, modelID, numberOfVideos, theme, videoLength
  });
  return newHistory as unknown as History | null;
}

export const updateHistory = async (id: string, stage: number) => {
  await client.mutations.updateHistoryStage({id, stage});
}

export const readHistory = async (id: string) => {
  const { data: history } = await client.queries.getHistory({id});
  return history as unknown as History | null;
}

export const deleteHistory = async (id: string) => {
  const { data: history } = await client.mutations.deleteHistory({id});
  return history as unknown as History | null;
}

export const subscribeHistory = async (_id: string) => {
  // With PostgreSQL backend, real-time updates come through the existing
  // EventBridge -> AppSync subscription (publish/receive) mechanism.
  // The observeQuery pattern is no longer available without DynamoDB models.
  return null;
}
