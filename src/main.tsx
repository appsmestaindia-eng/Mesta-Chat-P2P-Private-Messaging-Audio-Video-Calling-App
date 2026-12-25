import { installAndroidApp } from '@/lib/androidApp';
import { installOutgoingShare } from '@/lib/androidOutgoingShare';
import { installShareReceiver } from '@/lib/androidShare';
import { createRoot } from "react-dom/client";
import { installViewportSync } from "@/lib/viewport";
import App from "./App.tsx";
import { AppWrapper } from "./components/common/PageMeta.tsx";
import { ErrorBoundary } from "./components/common/ErrorBoundary.tsx";
import "./index.css";

installViewportSync();

createRoot(document.getElementById("root")!).render(
  <ErrorBoundary>
    <AppWrapper>
      <App />
    </AppWrapper>
  </ErrorBoundary>
);

installAndroidApp();
installOutgoingShare();
installShareReceiver();
