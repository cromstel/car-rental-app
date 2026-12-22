import * as net from 'node:net';
import * as tls from 'node:tls';
import {
  NotificationProviderError,
  type EmailProviderName,
  type EmailSendRequest,
  type EmailSendResult,
} from './types';

/**
 * SMTP — transactional email provider.
 *
 * Connects via TCP/TLS using Node's built-in net and tls modules.
 * Supports AUTH LOGIN, STARTTLS, and plain SMTP.
 */

const extractEmail = (fromStr: string): string => {
  const match = fromStr.match(/<([^>]+)>/);
  return match ? match[1] : fromStr.trim();
};

export type SmtpConfig = {
  host: string;
  port: number;
  user?: string;
  pass?: string;
  secure: boolean;
  from: string;
};

export const getSmtpConfig = (): SmtpConfig => {
  const host = process.env.SMTP_HOST || process.env.NOTIFICATION_SMTP_HOST;
  const portStr = process.env.SMTP_PORT || process.env.NOTIFICATION_SMTP_PORT || '587';
  const port = parseInt(portStr, 10) || 587;
  const user = process.env.SMTP_USER || process.env.NOTIFICATION_SMTP_USER;
  const pass = process.env.SMTP_PASSWORD || process.env.NOTIFICATION_SMTP_PASSWORD;
  const secureEnv = process.env.SMTP_SECURE || process.env.NOTIFICATION_SMTP_SECURE;
  const secure = secureEnv === 'true' || port === 465;
  const from = process.env.NOTIFICATION_EMAIL_FROM || process.env.SMTP_FROM;

  if (!host) {
    throw new NotificationProviderError(
      'smtp',
      'SMTP_HOST or NOTIFICATION_SMTP_HOST is not set (.env.example, IMPLEMENT.md §4)',
    );
  }
  if (!from) {
    throw new NotificationProviderError(
      'smtp',
      'NOTIFICATION_EMAIL_FROM is not set — sender address required for SMTP',
    );
  }

  return { host, port, user, pass, secure, from };
};

export const sendViaSmtp = async (
  config: SmtpConfig,
  request: EmailSendRequest,
): Promise<EmailSendResult> => {
  const fromEmail = extractEmail(config.from);

  return new Promise((resolve, reject) => {
    let socket: net.Socket | tls.TLSSocket;
    let buffer = '';
    let step = 0;

    const onError = (err: Error) => {
      socket.destroy();
      reject(new NotificationProviderError('smtp', err.message, 500));
    };

    const sendCommand = (cmd: string) => {
      socket.write(`${cmd}\r\n`);
    };

    const handleResponse = (line: string) => {
      const code = parseInt(line.slice(0, 3), 10);
      const isMultiLine = line.charAt(3) === '-';
      if (isMultiLine) return; // wait for final line of multi-line response

      if (code >= 400) {
        socket.destroy();
        reject(new NotificationProviderError('smtp', `SMTP error ${line}`, code));
        return;
      }

      switch (step) {
        case 0: // Greeting received (220)
          step = 1;
          sendCommand('EHLO localhost');
          break;
        case 1: // EHLO response received (250)
          if (!config.secure && config.port !== 465) {
            // Check if STARTTLS can be used (simplified: try STARTTLS if port is 587 or 25)
            step = 2;
            sendCommand('STARTTLS');
          } else if (config.user && config.pass) {
            step = 3;
            sendCommand('AUTH LOGIN');
          } else {
            step = 5;
            sendCommand(`MAIL FROM:<${fromEmail}>`);
          }
          break;
        case 2: // STARTTLS response (250)
          {
            const tlsSocket = tls.connect(
              {
                socket: socket as net.Socket,
                host: config.host,
                rejectUnauthorized: process.env.NODE_ENV === 'production',
              },
              () => {
                socket = tlsSocket;
                step = 1; // Re-issue EHLO over TLS
                sendCommand('EHLO localhost');
              },
            );
            tlsSocket.on('error', onError);
          }
          break;
        case 3: // AUTH LOGIN response (334 Username:)
          if (code === 334) {
            step = 4;
            sendCommand(Buffer.from(config.user!).toString('base64'));
          } else {
            step = 5;
            sendCommand(`MAIL FROM:<${fromEmail}>`);
          }
          break;
        case 4: // AUTH LOGIN password prompt response (334 Password:)
          if (code === 334) {
            step = 5;
            sendCommand(Buffer.from(config.pass!).toString('base64'));
          } else {
            step = 5;
            sendCommand(`MAIL FROM:<${fromEmail}>`);
          }
          break;
        case 5: // Authentication / MAIL FROM response (235 or 250)
          step = 6;
          sendCommand(`RCPT TO:<${request.to}>`);
          break;
        case 6: // RCPT TO response (250)
          step = 7;
          sendCommand('DATA');
          break;
        case 7: // DATA response (354)
          {
            step = 8;
            const messageId = `<${Date.now()}.${Math.random().toString(36).substring(2)}@citgroup.com>`;
            const emailContent = [
              `From: ${config.from}`,
              `To: ${request.to}`,
              `Subject: ${request.subject}`,
              `Message-ID: ${messageId}`,
              `MIME-Version: 1.0`,
              `Content-Type: text/html; charset=UTF-8`,
              ``,
              request.html,
              `.`,
            ].join('\r\n');
            sendCommand(emailContent);
          }
          break;
        case 8: // Data accepted response (250)
          step = 9;
          sendCommand('QUIT');
          break;
        case 9: // QUIT response (221)
          socket.destroy();
          resolve({ id: null });
          break;
        default:
          // eslint-disable-next-line no-console
          console.warn(`Unhandled SMTP step: ${step}`);
      }
    };

    if (config.secure || config.port === 465) {
      socket = tls.connect(
        {
          host: config.host,
          port: config.port,
          rejectUnauthorized: process.env.NODE_ENV === 'production',
        },
        () => {},
      );
    } else {
      socket = net.createConnection({ host: config.host, port: config.port }, () => {});
    }

    socket.on('error', onError);
    socket.setEncoding('utf8');
    socket.on('data', (chunk: string) => {
      buffer += chunk;
      let lineEnd = buffer.indexOf('\r\n');
      while (lineEnd !== -1) {
        const line = buffer.slice(0, lineEnd);
        buffer = buffer.slice(lineEnd + 2);
        handleResponse(line);
        lineEnd = buffer.indexOf('\r\n');
      }
    });
  });
};

export const SMTP_PROVIDER_NAME: EmailProviderName = 'smtp';
