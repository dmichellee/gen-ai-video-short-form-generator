import { type ClientSchema, a, defineData, defineFunction } from '@aws-amplify/backend';

const publishHandler = defineFunction({
  entry: "./publish.js"
})

export const generateShortFunction = defineFunction({
  entry: "./generateShort.ts",
  resourceGroupName: "data"
});

export const crudResolverFunction = defineFunction({
  entry: "./crudResolver.ts",
  resourceGroupName: "data"
});

const schema = a.schema({
  // Custom return types (replace DynamoDB models)
  HistoryItem: a.customType({
    id: a.string().required(),
    videoName: a.string().required(),
    modelID: a.string().required(),
    shortified: a.boolean().required(),
    stage: a.integer().required(),
    numberOfVideos: a.integer().required(),
    theme: a.string().required(),
    videoLength: a.integer().required(),
    owner: a.string(),
    createdAt: a.string(),
    updatedAt: a.string(),
  }),

  HighlightItem: a.customType({
    VideoName: a.string().required(),
    Index: a.string().required(),
    duration: a.integer(),
    Question: a.string(),
    Text: a.string(),
    owner: a.string(),
    createdAt: a.string(),
    updatedAt: a.string(),
  }),

  GalleryItem: a.customType({
    id: a.string().required(),
    historyId: a.string().required(),
    highlightId: a.string().required(),
    location: a.string().required(),
    question: a.string(),
    text: a.string(),
    type: a.string(),
    createdAt: a.string(),
    updatedAt: a.string(),
  }),

  GalleryListResult: a.customType({
    items: a.ref('GalleryItem').array(),
    hasMore: a.boolean(),
  }),

  // Keep existing custom types
  StageChanged: a.customType({
    videoId: a.string().required(),
    stage: a.integer().required(),
  }),

  ShortsInput: a.customType({
    CropHeight: a.integer(),
    CropWidth: a.integer(),
    SectionDuration: a.float(),
    Xoffset: a.float(),
    Yoffset: a.float(),
  }),

  // Custom queries (replace model.list/get)
  listHistories: a.query()
    .returns(a.ref('HistoryItem').array())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  getHistory: a.query()
    .arguments({ id: a.string().required() })
    .returns(a.ref('HistoryItem'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  listHighlights: a.query()
    .arguments({ VideoName: a.string().required() })
    .returns(a.ref('HighlightItem').array())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  listGalleries: a.query()
    .arguments({ type: a.string(), limit: a.integer(), offset: a.integer() })
    .returns(a.ref('GalleryListResult'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  // Custom mutations (replace model.create/update/delete)
  createHistory: a.mutation()
    .arguments({
      videoName: a.string().required(),
      modelID: a.string().required(),
      numberOfVideos: a.integer(),
      theme: a.string(),
      videoLength: a.integer(),
    })
    .returns(a.ref('HistoryItem'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  updateHistoryStage: a.mutation()
    .arguments({ id: a.string().required(), stage: a.integer().required() })
    .returns(a.ref('HistoryItem'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  deleteHistory: a.mutation()
    .arguments({ id: a.string().required() })
    .returns(a.ref('HistoryItem'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  updateHighlight: a.mutation()
    .arguments({ VideoName: a.string().required(), Index: a.string().required(), Question: a.string().required() })
    .returns(a.ref('HighlightItem'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  deleteGallery: a.mutation()
    .arguments({ id: a.string().required() })
    .returns(a.ref('GalleryItem'))
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(crudResolverFunction)),

  // Keep existing operations
  publish: a.mutation()
    .arguments({
      videoId: a.string().required(),
      stage: a.integer().required()
    })
    .returns(a.ref("StageChanged"))
    .authorization((allow) => [allow.authenticated(), allow.guest()])
    .handler(a.handler.function(publishHandler)),

  receive: a.subscription()
    .for(a.ref('publish'))
    .arguments({
      videoId: a.string().required(),
    })
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.custom({entry: './receive.js'})),

  generateShort: a.query()
    .arguments({
      inputs: a.string().required(),
      videoId: a.string().required(),
      highlight: a.integer().required(),
      question: a.string().required(),
    })
    .returns(a.string())
    .authorization((allow) => [allow.authenticated()])
    .handler(a.handler.function(generateShortFunction)),
});

export type Schema = ClientSchema<typeof schema>;

export const data = defineData({
  schema,
  name: "AWS-Shorts",
  authorizationModes: {
    defaultAuthorizationMode: "userPool",
  },
});
