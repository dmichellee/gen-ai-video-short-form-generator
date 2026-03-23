import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

export const client = generateClient<Schema>({authMode: 'userPool'});

export type Highlight = {
  VideoName: string;
  Index: string;
  duration?: number | null;
  Question?: string | null;
  Text?: string | null;
  owner?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export const fetchHighlight = async () => {
  // With PostgreSQL, listing all highlights requires a specific VideoName.
  // Return empty for the generic list case.
  return [] as Highlight[];
};

export const readHighlight = async (VideoName: string) => {
  const { data: highlights } = await client.queries.listHighlights({ VideoName });
  const list = (highlights ?? []) as unknown as Highlight[];
  list.sort((a, b) => parseInt(a.Index) - parseInt(b.Index));
  return list;
}

export const updateHighlight = async (VideoName: string, Index: string, Question: string) => {
  const { data: updated } = await client.mutations.updateHighlight({ VideoName, Index, Question });
  return updated;
};
