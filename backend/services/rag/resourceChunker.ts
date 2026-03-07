type CategoryType =
  | 'PARENTING_SKILLS_RELATIONSHIPS'
  | 'CHILD_DEVELOPMENT'
  | 'MENTAL_EMOTIONAL_HEALTH'
  | 'SAFETY_PROTECTION'
  | 'EDUCATION_LEARNING'
  | 'HEALTH_WELLBEING'
  | 'LIFE_SKILLS_INDEPENDENCE'
  | 'FAMILY_SUPPORT_COMMUNITY';

type AgeGroup =
  | 'AGE_0_3'
  | 'AGE_4_6'
  | 'AGE_7_10'
  | 'AGE_11_13'
  | 'AGE_14_18'
  | 'AGE_18_ABOVE';

type Language = 'ENGLISH' | 'SPANISH' | 'OTHER';

type ResourceType =
  | 'PDF'
  | 'TXT'
  | 'VIDEO'
  | 'WEBINAR'
  | 'WEBPAGE'
  | 'INTERACTIVE_QUIZ'
  | 'OTHER';

type CategoryLabel = {
  id: string;
  label_name: string;
  category: CategoryType;
};

type ResourceLabel = {
  id: string;
  resource_id: string;
  label_id: string;
  label: CategoryLabel;
};

type ExternalResources = {
  external_url: string;
};

type Resource = {
  id: string;
  title: string;
  description?: string | null;
  category: CategoryType;
  ageGroups: AgeGroup[];
  language: Language;
  resourceType: ResourceType;
  timeToRead: number;
  labels: ResourceLabel[];
  image_s3_key?: string | null;
  externalResources?: ExternalResources | null;
};

type Chunk = {
  index: number;
  content: string;
}

type ChunkedResource = {
  resourceId: string;
  chunkIndex: number;
  content: string;
}

const AGE_GROUP_ORDER: AgeGroup[] = [
  'AGE_0_3',
  'AGE_4_6',
  'AGE_7_10',
  'AGE_11_13',
  'AGE_14_18',
  'AGE_18_ABOVE',
];

// Based on ordered list, returns a corresponding comparator
function orderComparator<T extends string>(order: T[]) {
  const index = new Map<T, number>();
  order.forEach((v, i) => index.set(v, i));
  return (a: T, b: T) => {
    const ia = index.has(a) ? index.get(a)! : Number.POSITIVE_INFINITY;
    const ib = index.has(b) ? index.get(b)! : Number.POSITIVE_INFINITY;
    if (ia !== ib) return ia - ib;
    return a.localeCompare(b);
  };
}

const compareAgeGroups = orderComparator(AGE_GROUP_ORDER);

/**
 * Builds resource embedding text
 * 
 * @param resource a Resource object as described in prisma schema
 * @returns string -> The embedding text
 */
export function buildResourceEmbeddingText(resource: Resource) : string {
  const title = resource.title.trim();
  const description = resource.description ? resource.description.trim() : '';
  const category = resource.category;
  const resourceType = resource.resourceType;
  const language = resource.language;
  const timeToRead = String(resource.timeToRead);
  const ageGroups = Array.isArray(resource.ageGroups) ? [...resource.ageGroups].sort(compareAgeGroups) : [];
  const labels =
    Array.isArray(resource.labels) && resource.labels.length
      ? resource.labels.map((rl) => (rl.label?.label_name || '').trim()).filter(Boolean).sort()
      : [];
  
  const externalUrl = resource.externalResources?.external_url || '';

  const parts: string[] = [];
  parts.push('=== Resource ===');
  parts.push(`Title: ${title}`);
  if (description) parts.push(`Description: ${description}`);
  parts.push(`Category: ${category}`);
  parts.push(`Age Groups: ${ageGroups.join(', ')}`);
  parts.push(`Language: ${language}`);
  parts.push(`Resource Type: ${resourceType}`);
  parts.push(`Time to Read: ${timeToRead} minutes `);
  parts.push(`labels: ${labels.join(', ')}`);
  if (externalUrl) parts.push(`External URL: ${externalUrl}`);
  parts.push('=== End ===');

  return parts.join('\n');
}

/**
 * Performs fixed character-based chunking on given test
 * 
 * @param text The text to chunk
 * @param chunkSize The number of characters each chunk is maximum
 * @param overlap The amount of overlap between chunks
 * @returns List of chunk objects containing the index of chunk and content
 */
export function chunkText(text: string, chunkSize = 700, overlap = 100): Chunk[] {
  if (typeof text !== 'string' || !text) return [];
  const size = Math.max(1, Math.floor(chunkSize));
  const ov = Math.max(0, Math.floor(overlap));

  const chunks: Chunk[] = [];
  const step = size - ov > 0 ? size - ov : 1;

  let index = 0;
  for (let i = 0; i < text.length; i += step) {
    chunks.push({ index: index++, content: text.slice(i, i + size) });
  }

  return chunks;
}

/**
 * Chunks a given resource object. Resource objects are based on resources
 * as described in the prisma schema.
 * 
 * @param resource The resource (described in prisma schema) to chunk
 * @param chunkSize Size of chunk
 * @param overlap Size of overlap between chunks
 * @returns a list of ChunkedResource objects containing id of resource, chunk index, and content.
 */
export function chunkResource(resource: Resource, chunkSize=700, overlap=100) : ChunkedResource[] {
  const embeddingText = buildResourceEmbeddingText(resource);
  const chunks: Chunk[] = chunkText(embeddingText, chunkSize, overlap);
  const id = resource.id;
  const chunkedResources: ChunkedResource[] = [];
  for (const chunk of chunks) {
    chunkedResources.push({resourceId: id, chunkIndex: chunk.index, content: chunk.content});
  }

  return chunkedResources;
}