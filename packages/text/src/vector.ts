/**
 * This module has the ranked search by meaning. It ranks the documents of a corpus by the cosine of their embedding vectors, and it fuses two or more ranks.
 * A model outside this module gives the vectors. The index keeps each vector as 8-bit codes with one scale, so a corpus of 2,000 vectors of 384 numbers is 0.8 MB.
 * Each function has no I/O.
 */

/** The format of a vector index and of its bytes. A change of the shape of the index changes the format. */
export const VECTOR_FORMAT = "vectors/1";

/** The first 4 bytes of the binary form of an index: the text `VEC1`. */
const MAGIC = 0x31434556;
/** The bytes of the header of the binary form: the magic number, the count of numbers in a vector and the count of vectors. */
const HEADER_BYTES = 12;

/** A vector index of a corpus: one unit vector for each document, as 8-bit codes. */
export interface VectorIndex {
  readonly format: typeof VECTOR_FORMAT;
  /** The count of numbers in each vector. */
  readonly dims: number;
  /** The scale of each vector, in the order of the corpus. The number at position `j` of vector `i` is `codes[i × dims + j] × scales[i]`. */
  readonly scales: Float32Array;
  /** The codes of all vectors, one vector after the other: `dims` codes from -127 to 127 for each vector. */
  readonly codes: Int8Array;
}

/** The score of one document of a rank. */
export interface RankScore {
  /** The position of the document in the corpus. */
  readonly index: number;
  /** The score: larger is better. */
  readonly score: number;
}

/** The options of `fuseRanks`. */
export interface FuseOptions {
  /** The constant of reciprocal rank fusion: a positive number. The default is 60. A larger value gives less weight to the first places. */
  readonly k?: number;
  /** The count of places of each rank that the fusion reads. The default is all places. */
  readonly depth?: number;
}

/**
 * This function gives the vector divided by its length, so its length is 1.
 *
 * @param vector - The numbers of the vector.
 * @returns A new unit vector.
 * @throws RangeError when the vector is empty, has a number that is not finite, or has the length 0.
 */
export function unitVector(vector: ArrayLike<number>): Float32Array {
  if (vector.length === 0) throw new RangeError("unitVector: the vector is empty.");
  let sum = 0;
  for (let i = 0; i < vector.length; i++) {
    const value = vector[i] as number;
    if (!Number.isFinite(value)) throw new RangeError(`unitVector: the number at position ${i} is ${value}. Each number must be finite.`);
    sum += value * value;
  }
  if (sum === 0) throw new RangeError("unitVector: the vector has the length 0, so it has no direction.");
  const length = Math.sqrt(sum);
  return Float32Array.from(vector, (value) => value / length);
}

/**
 * This function makes the vector index of a corpus.
 *
 * - Each vector becomes a unit vector, then 8-bit codes: the largest number of the vector, without its sign, becomes the code 127.
 * - The error of a code is at most half of the scale of its vector, so the cosine changes by approximately 0.01 or less.
 *
 * @param vectors - The embedding vector of each document, in the order of the corpus.
 * @returns The index.
 * @throws RangeError when the vectors do not all have the same count of numbers, or when `unitVector` refuses a vector.
 */
export function vectorIndex(vectors: readonly ArrayLike<number>[]): VectorIndex {
  const dims = vectors[0]?.length ?? 0;
  const scales = new Float32Array(vectors.length);
  const codes = new Int8Array(vectors.length * dims);
  vectors.forEach((vector, document) => {
    if (vector.length !== dims) throw new RangeError(`vectorIndex: vector ${document} has ${vector.length} numbers, and vector 0 has ${dims}.`);
    const unit = unitVector(vector);
    let largest = 0;
    for (const value of unit) largest = Math.max(largest, Math.abs(value));
    const scale = largest / 127;
    scales[document] = scale;
    for (let j = 0; j < dims; j++) codes[document * dims + j] = Math.round((unit[j] as number) / scale);
  });
  return { format: VECTOR_FORMAT, dims, scales, codes };
}

/**
 * This function ranks the documents of a vector index for the embedding vector of a query, by the cosine.
 *
 * - The score of a document is the cosine of its vector and the vector of the query: from -1 to 1.
 * - The result has one score for each document, from the best to the worst. A tie keeps the order of the corpus.
 *
 * @param index - The index, from `vectorIndex` or `vectorIndexOf`.
 * @param query - The embedding vector of the query, from the model of the corpus.
 * @returns The score of each document, best first.
 * @throws RangeError when the query does not have `dims` numbers, or when `unitVector` refuses it.
 */
export function vectorRank(index: VectorIndex, query: ArrayLike<number>): RankScore[] {
  if (query.length !== index.dims) throw new RangeError(`vectorRank: the query has ${query.length} numbers, and the index has ${index.dims}.`);
  const unit = unitVector(query);
  const scores: RankScore[] = [];
  for (let document = 0; document < index.scales.length; document++) {
    let dot = 0;
    const start = document * index.dims;
    for (let j = 0; j < index.dims; j++) dot += (index.codes[start + j] as number) * (unit[j] as number);
    scores.push({ index: document, score: dot * (index.scales[document] as number) });
  }
  return scores.sort((a, b) => b.score - a.score);
}

/**
 * This function joins two or more ranks of the same corpus into one rank, by reciprocal rank fusion (Cormack, Clarke and Buettcher, 2009).
 *
 * - The score of a document is the sum, over the ranks, of 1 / (k + place). The first place is 1.
 * - A document that is not in a rank, or is after `depth` places, adds 0 for that rank. A document that is in no rank is not in the result.
 * - The scores of the input do not change the result. Only the places do. A tie keeps the order of the first rank that has the document.
 *
 * @param ranks - The ranks, each best first, for example from `vectorRank` and from `bm25Rank` of the entry `./bm25`.
 * @param options - The constant `k` and the depth.
 * @returns The fused rank, best first.
 * @throws RangeError when `k` is not a positive finite number, or `depth` is not a positive integer.
 */
export function fuseRanks(ranks: readonly (readonly { readonly index: number }[])[], options: FuseOptions = {}): RankScore[] {
  const k = options.k ?? 60;
  const depth = options.depth ?? Number.POSITIVE_INFINITY;
  if (!(Number.isFinite(k) && k > 0)) throw new RangeError(`fuseRanks: k is ${k}. It must be a positive finite number.`);
  if (!(depth === Number.POSITIVE_INFINITY || (Number.isInteger(depth) && depth > 0))) throw new RangeError(`fuseRanks: depth is ${depth}. It must be a positive integer.`);
  const scores = new Map<number, number>();
  for (const rank of ranks) {
    const places = Math.min(rank.length, depth);
    for (let place = 0; place < places; place++) {
      const document = (rank[place] as { readonly index: number }).index;
      scores.set(document, (scores.get(document) ?? 0) + 1 / (k + place + 1));
    }
  }
  return [...scores].map(([index, score]) => ({ index, score })).sort((a, b) => b.score - a.score);
}

/**
 * This function gives the binary form of an index: a header of 12 bytes, the scales as 32-bit floats, then the codes.
 * The numbers are little-endian. A file of this form loads with no parse step.
 *
 * @param index - The index.
 * @returns The bytes.
 */
export function vectorIndexBytes(index: VectorIndex): Uint8Array {
  const count = index.scales.length;
  const bytes = new Uint8Array(HEADER_BYTES + count * 4 + index.codes.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, MAGIC, true);
  view.setUint32(4, index.dims, true);
  view.setUint32(8, count, true);
  for (let i = 0; i < count; i++) view.setFloat32(HEADER_BYTES + i * 4, index.scales[i] as number, true);
  bytes.set(new Uint8Array(index.codes.buffer, index.codes.byteOffset, index.codes.length), HEADER_BYTES + count * 4);
  return bytes;
}

/**
 * This function reads an index from its binary form, from `vectorIndexBytes`.
 *
 * @param bytes - The bytes.
 * @returns The index. Its arrays are copies, so a change of the bytes does not change the index.
 * @throws RangeError when the bytes do not start with the magic number, or when their length does not agree with the header.
 */
export function vectorIndexOf(bytes: Uint8Array): VectorIndex {
  if (bytes.length < HEADER_BYTES) throw new RangeError(`vectorIndexOf: the data has ${bytes.length} bytes, fewer than the header of ${HEADER_BYTES}.`);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  if (view.getUint32(0, true) !== MAGIC) throw new RangeError("vectorIndexOf: the data does not start with the text VEC1.");
  const dims = view.getUint32(4, true);
  const count = view.getUint32(8, true);
  const expected = HEADER_BYTES + count * 4 + count * dims;
  if (bytes.length !== expected) throw new RangeError(`vectorIndexOf: the data has ${bytes.length} bytes. The header tells ${expected}.`);
  const scales = new Float32Array(count);
  for (let i = 0; i < count; i++) scales[i] = view.getFloat32(HEADER_BYTES + i * 4, true);
  const codes = new Int8Array(bytes.slice(HEADER_BYTES + count * 4).buffer);
  return { format: VECTOR_FORMAT, dims, scales, codes };
}
