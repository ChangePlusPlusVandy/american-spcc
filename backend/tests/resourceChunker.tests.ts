import { buildResourceEmbeddingText, chunkText, chunkResource } from '../services/rag/resourceChunker';

describe('resourceChunker', () => {
  test('buildResourceEmbeddingText includes fields and sorts labels & ageGroups', () => {
    const resource = {
      id: 'r1',
      title: '  My Title  ',
      description: ' A description. ',
      category: 'CHILD_DEVELOPMENT',
      ageGroups: ['AGE_14_18', 'AGE_4_6'],
      language: 'ENGLISH',
      resourceType: 'WEBPAGE',
      timeToRead: 5,
      labels: [
        { id: 'l1', resource_id: 'r1', label_id: 'la', label: { id: 'la', label_name: 'Zoo', category: 'CHILD_DEVELOPMENT' } },
        { id: 'l2', resource_id: 'r1', label_id: 'lb', label: { id: 'lb', label_name: 'Alpha', category: 'CHILD_DEVELOPMENT' } },
      ],
      image_s3_key: null,
      externalResources: null,
    } as any;

    const txt = buildResourceEmbeddingText(resource);
    expect(txt).toContain('Title: My Title');
    expect(txt).toContain('Description: A description.');
    expect(txt).toMatch(/labels?:\s*Alpha,\s*Zoo/i);
    expect(txt).toMatch(/Age Groups:\s*AGE_4_6,\s*AGE_14_18/);
  });

  test('chunkText returns single chunk for short text', () => {
    const short = 'short text';
    const chunks = chunkText(short, 100, 20);
    expect(chunks).toHaveLength(1);
    expect(chunks[0].index).toBe(0);
    expect(chunks[0].content).toBe(short);
  });

  test('chunkText produces overlapping chunks and advances deterministically', () => {
    // build a long text with spaces so we avoid odd splitting
    const word = 'word ';
    const repeat = 500; // ~500 chars
    const longText = Array.from({ length: repeat }).map(() => word).join('');
    const chunkSize = 100;
    const overlap = 20;
    console.log("important test here");
    const chunks = chunkText(longText, chunkSize, overlap);
    // console.log("chunks ", chunks[0].content.length);
    expect(chunks.length).toBeGreaterThan(1);
    

    // indices are sequential starting at 0
    const indices = chunks.map((c) => c.index);
    for (let i = 0; i < indices.length; i++) {
      expect(indices[i]).toBe(i);
    }

    // verify overlap between adjacent chunks
    for (let i = 0; i < chunks.length - 1; i++) {
      const a = chunks[i].content;
      const b = chunks[i + 1].content;
      const aTail = a.slice(-overlap);
      const bHead = b.slice(0, overlap);
      expect(aTail).toBe(bHead);
    }
  });

  test('chunkResource returns resourceId and deterministic chunks', () => {
    const resource = {
      id: 'res-123',
      title: 'Title',
      description: 'Desc',
      category: 'PDF',
      ageGroups: [],
      language: 'ENGLISH',
      resourceType: 'PDF',
      timeToRead: 1,
      labels: [],
      image_s3_key: null,
      externalResources: null,
    } as any;

    const a = chunkResource(resource, 50, 10);
    const b = chunkResource(resource, 50, 10);
    expect(a).toEqual(b); // deterministic
    expect(a.every((c) => c.resourceId === resource.id)).toBe(true);
    // chunkIndex sequential 0..N-1
    for (let i = 0; i < a.length; i++) {
      expect(a[i].chunkIndex).toBe(i);
    }
  });
});