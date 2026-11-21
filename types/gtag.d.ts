// Google Analytics gtag type definitions
declare global {
  interface Window {
    __gaMeasurementId?: string;
    __gaInitialized?: boolean;
    gtag: (
      command: "config" | "event" | "js" | "set",
      targetId: string | Date | Record<string, unknown>,
      config?: {
        page_path?: string;
        event_category?: string;
        event_label?: string;
        value?: number;
        custom_map?: Record<string, string>;
        [key: string]: any;
      },
    ) => void;
  }
}

export {};
