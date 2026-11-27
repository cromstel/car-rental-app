// Type declarations for africastalking module
declare module 'africastalking' {
  interface AfricasTalkingClient {
    SMS: {
      send(options: { to: string; sender: string; text: string }): Promise<{
        id?: string;
        [key: string]: unknown;
      }>;
    };
  }

  interface AfricasTalkingOptions {
    username: string;
    apiKey: string;
  }

  function getInstance(options: AfricasTalkingOptions): AfricasTalkingClient;

  export = getInstance;
}
