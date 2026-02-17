import React, { useEffect, useState } from 'react';
import {
  Drawer,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Typography,
  Box,
  Chip,
  Divider,
  IconButton,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import { useNavigate } from 'react-router-dom';
import { ContextTypeRegistry } from '../types';
import { getContextTypes } from '../utils/api';

interface NewContextDrawerProps {
  open: boolean;
  onClose: () => void;
  newTypeNotifications: string[];
  onClearNewType: (type: string) => void;
}

export const NewContextDrawer: React.FC<NewContextDrawerProps> = ({
  open,
  onClose,
  newTypeNotifications,
  onClearNewType,
}) => {
  const navigate = useNavigate();
  const [newTypes, setNewTypes] = useState<ContextTypeRegistry[]>([]);

  useEffect(() => {
    if (open) {
      getContextTypes('NEW').then(setNewTypes).catch(console.error);
    }
  }, [open, newTypeNotifications]);

  const handleSelect = (type: string) => {
    onClearNewType(type);
    onClose();
    navigate(`/inspect/${encodeURIComponent(type)}`);
  };

  const formatTime = (ts: number) => new Date(ts).toLocaleTimeString();

  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: 420 } }}>
      <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="h6">New Context Types</Typography>
        <IconButton onClick={onClose}>
          <CloseIcon />
        </IconButton>
      </Box>
      <Divider />
      {newTypes.length === 0 ? (
        <Box sx={{ p: 3, textAlign: 'center' }}>
          <Typography color="text.secondary">No new context types discovered yet</Typography>
        </Box>
      ) : (
        <List>
          {newTypes.map((ct) => {
            const isRecentlyNew = newTypeNotifications.includes(ct.type);
            return (
              <ListItem key={ct.type} disablePadding>
                <ListItemButton onClick={() => handleSelect(ct.type)} sx={isRecentlyNew ? { bgcolor: 'action.hover' } : {}}>
                  <ListItemText
                    primary={
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                        <Typography variant="body1" sx={{ fontFamily: 'monospace', fontWeight: 500 }}>
                          {ct.type}
                        </Typography>
                        {isRecentlyNew && <Chip label="NEW" size="small" color="warning" sx={{ height: 20, fontSize: '0.7rem' }} />}
                        {ct.schema_version > 0 && (
                          <Chip label={`v${ct.schema_version}`} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
                        )}
                      </Box>
                    }
                    secondary={
                      <Typography variant="caption" color="text.secondary">
                        First: {formatTime(ct.first_seen_ts)} | Last: {formatTime(ct.last_seen_ts)} | Count: {ct.seen_count}
                      </Typography>
                    }
                  />
                </ListItemButton>
              </ListItem>
            );
          })}
        </List>
      )}
    </Drawer>
  );
};
