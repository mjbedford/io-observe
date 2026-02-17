import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Box,
  Typography,
  Tabs,
  Tab,
  Button,
  Chip,
  Paper,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Alert,
  Divider,
  Stack,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import BlockIcon from '@mui/icons-material/Block';
import UndoIcon from '@mui/icons-material/Undo';
import { ContextTypeDetail, SchemaVersion } from '../types';
import { getContextType, getSchemaVersions, approveContextType, unapproveContextType, ignoreContextType } from '../utils/api';
import { JsonViewer } from '../components/JsonViewer';
import { SchemaTreeView } from '../components/SchemaTreeView';

export const InspectorPage: React.FC = () => {
  const { type } = useParams<{ type: string }>();
  const navigate = useNavigate();
  const decodedType = type ? decodeURIComponent(type) : '';

  const [detail, setDetail] = useState<ContextTypeDetail | null>(null);
  const [schemas, setSchemas] = useState<SchemaVersion[]>([]);
  const [tab, setTab] = useState(0);
  const [selectedSampleIdx, setSelectedSampleIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    if (!decodedType) return;
    getContextType(decodedType).then(setDetail).catch((e) => setError(e.message));
    getSchemaVersions(decodedType).then(setSchemas).catch(console.error);
  };

  useEffect(() => {
    load();
    const interval = setInterval(load, 5000);
    return () => clearInterval(interval);
  }, [decodedType]);

  const handleApprove = async () => {
    if (!decodedType) return;
    await approveContextType(decodedType);
    load();
  };

  const handleUnapprove = async () => {
    if (!decodedType) return;
    await unapproveContextType(decodedType);
    load();
  };

  const handleIgnore = async () => {
    if (!decodedType) return;
    await ignoreContextType(decodedType);
    navigate('/');
  };

  if (error) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">{error}</Alert>
      </Box>
    );
  }

  if (!detail) {
    return (
      <Box sx={{ p: 3 }}>
        <Typography>Loading...</Typography>
      </Box>
    );
  }

  const formatTime = (ts: number) => new Date(ts).toLocaleString();

  return (
    <Box sx={{ p: 3 }}>
      <Button
        startIcon={<ArrowBackIcon />}
        onClick={() => navigate('/')}
        sx={{ mb: 2 }}
      >
        Back
      </Button>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 2 }}>
        <Typography variant="h5" sx={{ fontFamily: 'monospace' }}>
          {detail.type}
        </Typography>
        <Chip
          label={detail.status}
          color={detail.status === 'APPROVED' ? 'success' : detail.status === 'NEW' ? 'warning' : 'default'}
          size="small"
        />
        {detail.schema_version > 0 && (
          <Chip label={`Schema v${detail.schema_version}`} size="small" variant="outlined" color="info" />
        )}
      </Box>

      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Typography variant="body2" color="text.secondary">
          First seen: {formatTime(detail.first_seen_ts)}
        </Typography>
        <Typography variant="body2" color="text.secondary">|</Typography>
        <Typography variant="body2" color="text.secondary">
          Last seen: {formatTime(detail.last_seen_ts)}
        </Typography>
        <Typography variant="body2" color="text.secondary">|</Typography>
        <Typography variant="body2" color="text.secondary">
          Count: {detail.seen_count}
        </Typography>
        <Typography variant="body2" color="text.secondary">|</Typography>
        <Typography variant="body2" color="text.secondary">
          Sources: {JSON.parse(detail.source_apps_json).join(', ') || 'unknown'}
        </Typography>
      </Stack>

      <Stack direction="row" spacing={1} sx={{ mb: 3 }}>
        {detail.status === 'NEW' && (
          <>
            <Button variant="contained" color="success" startIcon={<CheckCircleIcon />} onClick={handleApprove}>
              Approve
            </Button>
            <Button variant="outlined" color="error" startIcon={<BlockIcon />} onClick={handleIgnore}>
              Ignore
            </Button>
          </>
        )}
        {detail.status === 'APPROVED' && (
          <Button variant="outlined" color="warning" startIcon={<UndoIcon />} onClick={handleUnapprove}>
            Unapprove
          </Button>
        )}
      </Stack>

      <Paper sx={{ mb: 2 }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)}>
          <Tab label={`Samples (${detail.samples.length})`} />
          <Tab label="Schema" />
          <Tab label={`History (${schemas.length})`} />
        </Tabs>
        <Divider />

        <Box sx={{ p: 2 }}>
          {tab === 0 && (
            <Box>
              {detail.samples.length > 0 && (
                <FormControl size="small" sx={{ mb: 2, minWidth: 200 }}>
                  <InputLabel>Sample</InputLabel>
                  <Select
                    value={selectedSampleIdx}
                    label="Sample"
                    onChange={(e) => setSelectedSampleIdx(Number(e.target.value))}
                  >
                    {detail.samples.map((s, i) => (
                      <MenuItem key={s.id} value={i}>
                        #{s.id} - {new Date(s.ts).toLocaleTimeString()} {s.source_app ? `(${s.source_app})` : ''}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              )}
              {detail.samples.length > 0 ? (
                <JsonViewer data={JSON.parse(detail.samples[selectedSampleIdx]?.payload_json || '{}')} />
              ) : (
                <Typography color="text.secondary">No samples collected yet</Typography>
              )}
            </Box>
          )}

          {tab === 1 && <SchemaTreeView schema={detail.latestSchema} />}

          {tab === 2 && (
            <Box>
              {schemas.length === 0 ? (
                <Typography color="text.secondary">No schema versions yet</Typography>
              ) : (
                schemas.map((sv) => {
                  const diff = sv.diff_from_prev_json ? JSON.parse(sv.diff_from_prev_json) : null;
                  return (
                    <Paper key={sv.id} variant="outlined" sx={{ p: 2, mb: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                        <Typography variant="subtitle2">Version {sv.schema_version}</Typography>
                        <Chip label={sv.schema_hash.substring(0, 12)} size="small" variant="outlined" sx={{ fontFamily: 'monospace', fontSize: '0.7rem' }} />
                        <Typography variant="caption" color="text.secondary">
                          {formatTime(sv.created_ts)}
                        </Typography>
                      </Box>
                      {diff && (diff.addedPaths?.length > 0 || diff.removedPaths?.length > 0 || diff.changedTypePaths?.length > 0) && (
                        <Box sx={{ mt: 1 }}>
                          {diff.addedPaths?.map((p: string) => (
                            <Chip key={`+${p}`} label={`+ ${p}`} size="small" color="success" sx={{ mr: 0.5, mb: 0.5, fontFamily: 'monospace', fontSize: '0.7rem' }} />
                          ))}
                          {diff.removedPaths?.map((p: string) => (
                            <Chip key={`-${p}`} label={`- ${p}`} size="small" color="error" sx={{ mr: 0.5, mb: 0.5, fontFamily: 'monospace', fontSize: '0.7rem' }} />
                          ))}
                          {diff.changedTypePaths?.map((p: string) => (
                            <Chip key={`~${p}`} label={`~ ${p}`} size="small" color="warning" sx={{ mr: 0.5, mb: 0.5, fontFamily: 'monospace', fontSize: '0.7rem' }} />
                          ))}
                        </Box>
                      )}
                    </Paper>
                  );
                })
              )}
            </Box>
          )}
        </Box>
      </Paper>
    </Box>
  );
};
