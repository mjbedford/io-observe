import React, { useState } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import {
  AppBar,
  Toolbar,
  Typography,
  Badge,
  Button,
  Box,
  CssBaseline,
  ThemeProvider,
  createTheme,
} from '@mui/material';
import NotificationsActiveIcon from '@mui/icons-material/NotificationsActive';
import RadarIcon from '@mui/icons-material/Radar';
import { useWebSocket } from './hooks/useWebSocket';
import { useIOConnectObserver } from './hooks/useIOConnectObserver';
import { NewContextDrawer } from './components/NewContextDrawer';
import { ObservedPage } from './pages/ObservedPage';
import { InspectorPage } from './pages/InspectorPage';
import IOConnectProviderWrapper from './components/IOConnectProviderWrapper';

const darkTheme = createTheme({
  palette: {
    mode: 'dark',
    primary: { main: '#90caf9' },
    secondary: { main: '#ce93d8' },
  },
});

const AppContent: React.FC = () => {
  const { counts, newTypes, schemaChanges, clearNewType, clearSchemaChange } = useWebSocket();
  const [drawerOpen, setDrawerOpen] = useState(false);

  // Subscribe to io.Connect shared contexts (no-ops when not in io.Connect)
  useIOConnectObserver();

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100vh' }}>
      <AppBar position="static">
        <Toolbar>
          <RadarIcon sx={{ mr: 1 }} />
          <Typography variant="h6" component="div" sx={{ flexGrow: 1 }}>
            io-observe
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
            <Typography variant="body2" color="inherit">
              Approved: {counts.approvedCount}
            </Typography>
            <Typography variant="body2" color="inherit">
              Ignored: {counts.ignoredCount}
            </Typography>
            <Button
              color="inherit"
              startIcon={
                <Badge badgeContent={counts.newCount} color="warning">
                  <NotificationsActiveIcon />
                </Badge>
              }
              onClick={() => setDrawerOpen(true)}
            >
              Contexts
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      <Box sx={{ flex: 1 }}>
        <Routes>
          <Route
            path="/"
            element={
              <ObservedPage
                schemaChanges={schemaChanges}
                onClearSchemaChange={clearSchemaChange}
              />
            }
          />
          <Route path="/inspect/:type" element={<InspectorPage />} />
        </Routes>
      </Box>

      <NewContextDrawer
        open={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        newTypeNotifications={newTypes}
        onClearNewType={clearNewType}
      />
    </Box>
  );
};

const App: React.FC = () => {
  return (
    <ThemeProvider theme={darkTheme}>
      <CssBaseline />
      <IOConnectProviderWrapper>
        <BrowserRouter>
          <AppContent />
        </BrowserRouter>
      </IOConnectProviderWrapper>
    </ThemeProvider>
  );
};

export default App;
