import React, { useState, useEffect } from 'react';

let IOConnectProvider: React.ComponentType<{ settings: any; children: React.ReactNode }> | null = null;
let IOBrowserFactory: ((config?: any) => Promise<any>) | null = null;

try {
  // Dynamic requires — these packages are only available inside an io.Connect environment
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const hooks = await import('@interopio/react-hooks');
  IOConnectProvider = hooks.IOConnectProvider;

  const browser = await import('@interopio/browser');
  IOBrowserFactory = browser.default;
} catch {
  // Not available — running outside io.Connect
}

interface Props {
  children: React.ReactNode;
}

const IOConnectProviderWrapper: React.FC<Props> = ({ children }) => {
  const [available, setAvailable] = useState<boolean | null>(null);

  useEffect(() => {
    if (!IOConnectProvider || !IOBrowserFactory) {
      setAvailable(false);
      return;
    }
    // Check if we're actually inside an io.Connect container
    const hasGlue = !!(window as any).glue42gd || !!(window as any).iodesktop || !!(window as any).iobrowser;
    setAvailable(hasGlue);
  }, []);

  if (available === null) {
    return null; // still checking
  }

  if (available && IOConnectProvider && IOBrowserFactory) {
    const settings = {
      browser: { factory: IOBrowserFactory },
    };
    return <IOConnectProvider settings={settings}>{children}</IOConnectProvider>;
  }

  return <>{children}</>;
};

export default IOConnectProviderWrapper;
