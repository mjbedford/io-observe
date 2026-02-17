import React from 'react';
import { Box, Typography, Chip } from '@mui/material';

interface SchemaNode {
  kind: 'primitive' | 'object' | 'array';
  types?: string[];
  properties?: Record<string, SchemaNode>;
  required?: string[];
  items?: SchemaNode | null;
}

interface SchemaTreeViewProps {
  schema: SchemaNode | null;
}

const NodeView: React.FC<{ name: string; node: SchemaNode; required: boolean; depth: number }> = ({
  name,
  node,
  required,
  depth,
}) => {
  const indent = depth * 20;

  if (node.kind === 'primitive') {
    return (
      <Box sx={{ pl: `${indent}px`, py: 0.3, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography variant="body2" component="span" sx={{ fontFamily: 'monospace', fontWeight: required ? 700 : 400 }}>
          {name}
        </Typography>
        <Chip label={node.types?.join(' | ') || 'unknown'} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
        {required && <Chip label="required" size="small" color="primary" sx={{ height: 20, fontSize: '0.7rem' }} />}
      </Box>
    );
  }

  if (node.kind === 'array') {
    return (
      <Box>
        <Box sx={{ pl: `${indent}px`, py: 0.3, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="body2" component="span" sx={{ fontFamily: 'monospace', fontWeight: required ? 700 : 400 }}>
            {name}[]
          </Typography>
          <Chip label="array" size="small" color="info" sx={{ height: 20, fontSize: '0.7rem' }} />
          {required && <Chip label="required" size="small" color="primary" sx={{ height: 20, fontSize: '0.7rem' }} />}
        </Box>
        {node.items && <NodeView name="items" node={node.items} required={false} depth={depth + 1} />}
      </Box>
    );
  }

  // object
  const requiredSet = new Set(node.required || []);
  return (
    <Box>
      <Box sx={{ pl: `${indent}px`, py: 0.3, display: 'flex', alignItems: 'center', gap: 1 }}>
        <Typography variant="body2" component="span" sx={{ fontFamily: 'monospace', fontWeight: required ? 700 : 400 }}>
          {name}
        </Typography>
        <Chip label="object" size="small" color="secondary" sx={{ height: 20, fontSize: '0.7rem' }} />
        {required && <Chip label="required" size="small" color="primary" sx={{ height: 20, fontSize: '0.7rem' }} />}
      </Box>
      {node.properties &&
        Object.entries(node.properties)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, child]) => (
            <NodeView key={key} name={key} node={child} required={requiredSet.has(key)} depth={depth + 1} />
          ))}
    </Box>
  );
};

export const SchemaTreeView: React.FC<SchemaTreeViewProps> = ({ schema }) => {
  if (!schema) {
    return <Typography color="text.secondary">No schema inferred yet</Typography>;
  }

  return (
    <Box sx={{ bgcolor: 'background.paper', p: 2, borderRadius: 1, border: '1px solid', borderColor: 'divider' }}>
      <NodeView name="root" node={schema} required={false} depth={0} />
    </Box>
  );
};
