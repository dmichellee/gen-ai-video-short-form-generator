import { generateClient } from 'aws-amplify/data';
import type { Schema } from '../../amplify/data/resource';

export const client = generateClient<Schema>({authMode: 'userPool'});

export type Gallery = {
  id: string;
  historyId: string;
  highlightId: string;
  location: string;
  question?: string | null;
  text?: string | null;
  type?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
};

export const fetchGallery = async (offset: number = 0, limit: number = 3) => {
  const { data: result } = await client.queries.listGalleries({
    type: 'gallery',
    limit,
    offset,
  });

  return {
    hasMorePage: result?.hasMore ?? false,
    galleries: (result?.items ?? []) as unknown as Gallery[],
  };
};

export const deleteGallery = async (id: string) => {
  const { data: gallery } = await client.mutations.deleteGallery({id});
  return gallery as unknown as Gallery | null;
}
