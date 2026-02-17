import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Paper,
  Chip,
  IconButton,
  Tooltip,
} from '@mui/material';
import VisibilityIcon from '@mui/icons-material/Visibility';
import UndoIcon from '@mui/icons-material/Undo';
import { ContextTypeRegistry } from '../types';
import { getContextTypes, unapproveContextType } from '../utils/api';

interface ObservedPageProps {
  schemaChanges: { type: string; schemaVersion: number; diffSummary: string }[];
  onClearSchemaChange: (type: string) => void;
}

export const ObservedPage: React.FC<ObservedPageProps> = ({ schemaChanges, onClearSchemaChange }) => {
  const navigate = useNavigate();
  const [approved, setApproved] = useState<ContextTypeRegistry[]>([]);

  const load = () => {
    getContextTypes('APPROVED').then(setApproved).catch(console.error);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (ts: number) => new Date(ts).toLocaleTimeString();
  const hasSchemaChange = (type: string) => schemaChanges.some((s) => s.type === type);

  const handleInspect = (type: string) => {
    onClearSchemaChange(type);
    navigate(`/inspect/${encodeURIComponent(type)}`);
  };

  const handleUnapprove = async (type: string) => {
    await unapproveContextType(type);
    load();
  };

  return (
    <Box sx={{ p: 3 }}>
      <Typography variant="h5" sx={{ mb: 2 }}>
        Observed Contexts (Approved)
      </Typography>

      {approved.length === 0 ? (
        <Paper sx={{ p: 4, textAlign: 'center' }}>
          <Typography color="text.secondary">
            No approved context types yet. Open the Contexts drawer to discover and approve new types.
          </Typography>
        </Paper>
      ) : (
        <TableContainer component={Paper}>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell>Context Type</TableCell>
                <TableCell>Last Seen</TableCell>
                <TableCell align="right">Count</TableCell>
                <TableCell align="right">Schema Version</TableCell>
                <TableCell>Sources</TableCell>
                <TableCell align="center">Actions</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {approved.map((ct) => (
                <TableRow
                  key={ct.type}
                  sx={hasSchemaChange(ct.type) ? { bgcolor: 'warning.light', '&:hover': { bgcolor: 'warning.main' } } : {}}
                >
                  <TableCell>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                      <Typography sx={{ fontFamily: 'monospace' }}>{ct.type}</Typography>
                      {hasSchemaChange(ct.type) && (
                        <Chip label="Schema Changed" size="small" color="warning" sx={{ fontSize: '0.7rem' }} />
                      )}
                    </Box>
                  </TableCell>
                  <TableCell>{formatTime(ct.last_seen_ts)}</TableCell>
                  <TableCell align="right">{ct.seen_count}</TableCell>
                  <TableCell align="right">
                    <Chip label={`v${ct.schema_version}`} size="small" variant="outlined" />
                  </TableCell>
                  <TableCell>
                    <Typography variant="caption">
                      {JSON.parse(ct.source_apps_json).join(', ')}
                    </Typography>
                  </TableCell>
                  <TableCell align="center">
                    <Tooltip title="Inspect">
                      <IconButton size="small" onClick={() => handleInspect(ct.type)}>
                        <VisibilityIcon />
                      </IconButton>
                    </Tooltip>
                    <Tooltip title="Unapprove">
                      <IconButton size="small" color="warning" onClick={() => handleUnapprove(ct.type)}>
                        <UndoIcon />
                      </IconButton>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
};
