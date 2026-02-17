import * as crypto from 'crypto';
import { SchemaNode, SchemaDiff } from '../types/index.js';

export function inferSchema(samples: any[], requiredThreshold: number): SchemaNode | null {
  if (samples.length === 0) return null;
  return inferNode(samples, requiredThreshold);
}

function inferNode(values: any[], requiredThreshold: number): SchemaNode {
  const nonNull = values.filter((v) => v !== null && v !== undefined);
  if (nonNull.length === 0) {
    return { kind: 'primitive', types: ['null'] };
  }

  const typeSet = new Set(nonNull.map(classifyType));

  // If all are objects (and not arrays)
  if (typeSet.size === 1 && typeSet.has('object')) {
    return inferObjectNode(nonNull, requiredThreshold);
  }

  // If all are arrays
  if (typeSet.size === 1 && typeSet.has('array')) {
    return inferArrayNode(nonNull, requiredThreshold);
  }

  // Mixed or primitive
  const types = Array.from(new Set(values.map(classifyType))).sort();
  return { kind: 'primitive', types };
}

function inferObjectNode(objects: any[], requiredThreshold: number): SchemaNode {
  const propCounts: Record<string, number> = {};
  const propValues: Record<string, any[]> = {};

  for (const obj of objects) {
    for (const key of Object.keys(obj)) {
      propCounts[key] = (propCounts[key] || 0) + 1;
      if (!propValues[key]) propValues[key] = [];
      propValues[key].push(obj[key]);
    }
  }

  const properties: Record<string, SchemaNode> = {};
  const required: string[] = [];

  for (const [key, count] of Object.entries(propCounts)) {
    properties[key] = inferNode(propValues[key], requiredThreshold);
    if (count / objects.length >= requiredThreshold) {
      required.push(key);
    }
  }

  return { kind: 'object', properties, required: required.sort() };
}

function inferArrayNode(arrays: any[], requiredThreshold: number): SchemaNode {
  const allItems = arrays.flatMap((arr) => arr);
  if (allItems.length === 0) {
    return { kind: 'array', items: null };
  }
  return { kind: 'array', items: inferNode(allItems, requiredThreshold) };
}

function classifyType(value: any): string {
  if (value === null || value === undefined) return 'null';
  if (Array.isArray(value)) return 'array';
  return typeof value;
}

// Flatten schema to sorted path entries for hashing
export function flattenSchema(node: SchemaNode, prefix = ''): string[] {
  const lines: string[] = [];

  if (node.kind === 'primitive') {
    lines.push(`path=${prefix || '.'} type=${node.types.join('|')}`);
  } else if (node.kind === 'object') {
    for (const [key, child] of Object.entries(node.properties).sort(([a], [b]) => a.localeCompare(b))) {
      const childPath = prefix ? `${prefix}.${key}` : key;
      lines.push(...flattenSchema(child, childPath));
    }
  } else if (node.kind === 'array') {
    const arrayPath = `${prefix}[]`;
    if (node.items) {
      lines.push(...flattenSchema(node.items, arrayPath));
    } else {
      lines.push(`path=${arrayPath} type=unknown`);
    }
  }

  return lines;
}

export function computeSchemaHash(node: SchemaNode): string {
  const flat = flattenSchema(node);
  const joined = flat.sort().join('\n');
  return crypto.createHash('sha256').update(joined).digest('hex');
}

export function computeSchemaDiff(oldNode: SchemaNode | null, newNode: SchemaNode): SchemaDiff {
  const oldFlat = new Set(oldNode ? flattenSchema(oldNode) : []);
  const newFlat = new Set(flattenSchema(newNode));

  const oldPaths = new Map<string, string>();
  const newPaths = new Map<string, string>();

  for (const line of oldFlat) {
    const match = line.match(/^path=(\S+)\s+type=(.+)$/);
    if (match) oldPaths.set(match[1], match[2]);
  }
  for (const line of newFlat) {
    const match = line.match(/^path=(\S+)\s+type=(.+)$/);
    if (match) newPaths.set(match[1], match[2]);
  }

  const addedPaths: string[] = [];
  const removedPaths: string[] = [];
  const changedTypePaths: string[] = [];

  for (const [path, type] of newPaths) {
    if (!oldPaths.has(path)) {
      addedPaths.push(path);
    } else if (oldPaths.get(path) !== type) {
      changedTypePaths.push(path);
    }
  }
  for (const path of oldPaths.keys()) {
    if (!newPaths.has(path)) {
      removedPaths.push(path);
    }
  }

  return {
    addedPaths: addedPaths.sort(),
    removedPaths: removedPaths.sort(),
    changedTypePaths: changedTypePaths.sort(),
  };
}

export function diffSummary(diff: SchemaDiff): string {
  const parts: string[] = [];
  if (diff.addedPaths.length > 0) parts.push(`+${diff.addedPaths.length} fields`);
  if (diff.removedPaths.length > 0) parts.push(`-${diff.removedPaths.length} fields`);
  if (diff.changedTypePaths.length > 0) parts.push(`~${diff.changedTypePaths.length} type changes`);
  return parts.join(', ') || 'no changes';
}
