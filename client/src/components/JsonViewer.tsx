import React from 'react';
import { Box } from '@mui/material';

interface JsonViewerProps {
  data: any;
}

export const JsonViewer: React.FC<JsonViewerProps> = ({ data }) => {
  const formatted = typeof data === 'string' ? data : JSON.stringify(data, null, 2);

  return (
    <Box
      component="pre"
      sx={{
        bgcolor: '#1e1e1e',
        color: '#d4d4d4',
        p: 2,
        borderRadius: 1,
        overflow: 'auto',
        maxHeight: 500,
        fontSize: '0.85rem',
        fontFamily: '"Fira Code", "Consolas", monospace',
        m: 0,
      }}
    >
      {formatted}
    </Box>
  );
};
