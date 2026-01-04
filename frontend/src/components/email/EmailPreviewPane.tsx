'use client';

import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Reply, ReplyAll, Forward, Star, Archive, Trash2, MoreHorizontal, X } from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

type Category = 'FOCUS' | 'REVIEW' | 'JUNK';

interface Email {
  id: string;
  gmail_id: string;
  from_address: string;
  from_name: string | null;
  to_addresses: string[];
  cc_addresses: string[];
  subject: string | null;
  snippet: string | null;
  body_text: string | null;
  body_html: string | null;
  received_at: string;
  is_read: boolean;
  is_starred: boolean;
  category: Category;
  has_attachments: boolean;
}

interface EmailPreviewPaneProps {
  email: Email | null;
  isLoading?: boolean;
  onClose?: () => void;
  onReply?: (email: Email) => void;
  onReplyAll?: (email: Email) => void;
  onForward?: (email: Email) => void;
  onStar?: (emailId: string) => void;
  onArchive?: (emailId: string) => void;
  onDelete?: (emailId: string) => void;
}

export function EmailPreviewPane({
  email,
  isLoading,
  onClose,
  onReply,
  onReplyAll,
  onForward,
  onStar,
  onArchive,
  onDelete,
}: EmailPreviewPaneProps) {
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [iframeHeight, setIframeHeight] = useState(400);

  useEffect(() => {
    const iframe = iframeRef.current;
    if (!iframe || !email?.body_html) return;

    const resizeIframe = () => {
      try {
        const iframeDoc = iframe.contentDocument || iframe.contentWindow?.document;
        if (iframeDoc) {
          const height = iframeDoc.documentElement.scrollHeight;
          setIframeHeight(Math.max(height, 400));
        }
      } catch (e) {
        // Cross-origin or access error, use default height
        setIframeHeight(400);
      }
    };

    iframe.addEventListener('load', resizeIframe);
    return () => iframe.removeEventListener('load', resizeIframe);
  }, [email?.body_html]);

  if (isLoading) {
    return (
      <div className="flex h-full w-full items-center justify-center border-l border-border bg-card">
        <div className="text-center">
          <div className="h-8 w-8 mx-auto animate-spin rounded-full border-4 border-accent border-t-transparent" />
          <p className="mt-4 text-muted-foreground">Loading email...</p>
        </div>
      </div>
    );
  }

  if (!email) {
    return (
      <div className="flex h-full w-full items-center justify-center border-l border-border bg-card">
        <div className="text-center">
          <p className="text-muted-foreground">Select an email to preview</p>
        </div>
      </div>
    );
  }

  const fromDisplay = email.from_name || email.from_address;
  const timeAgo = formatDistanceToNow(new Date(email.received_at), { addSuffix: true });

  return (
    <div className="flex h-full w-full flex-col border-l border-border bg-card">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-border p-4">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onReply?.(email)}
            title="Reply"
          >
            <Reply className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onReplyAll?.(email)}
            title="Reply All"
          >
            <ReplyAll className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onForward?.(email)}
            title="Forward"
          >
            <Forward className="h-4 w-4" />
          </Button>

          <Separator orientation="vertical" className="mx-2 h-6" />

          <Button
            variant="ghost"
            size="icon"
            onClick={() => onStar?.(email.id)}
            title={email.is_starred ? 'Unstar' : 'Star'}
          >
            <Star
              className={`h-4 w-4 ${
                email.is_starred ? 'fill-accent text-accent' : ''
              }`}
            />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onArchive?.(email.id)}
            title="Archive"
          >
            <Archive className="h-4 w-4" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => onDelete?.(email.id)}
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="icon" title="More">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </div>

        {onClose && (
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>

      {/* Email Content */}
      <ScrollArea className="flex-1">
        <div className="p-6">
          {/* Subject */}
          <h2 className="mb-4 text-2xl font-bold text-foreground">
            {email.subject || '(No Subject)'}
          </h2>

          {/* From/To Info */}
          <div className="mb-6 space-y-2">
            <div className="flex items-start gap-2">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
                {fromDisplay.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <p className="font-medium text-foreground">{fromDisplay}</p>
                  <p className="text-sm text-muted-foreground">{timeAgo}</p>
                </div>
                <p className="text-sm text-muted-foreground">{email.from_address}</p>
                {email.to_addresses && email.to_addresses.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    to {email.to_addresses.join(', ')}
                  </p>
                )}
                {email.cc_addresses && email.cc_addresses.length > 0 && (
                  <p className="text-sm text-muted-foreground">
                    cc {email.cc_addresses.join(', ')}
                  </p>
                )}
              </div>
            </div>
          </div>

          <Separator className="my-4" />

          {/* Email Body */}
          <div className="prose prose-sm dark:prose-invert max-w-none">
            {email.body_html ? (
              <iframe
                ref={iframeRef}
                srcDoc={`
                  <!DOCTYPE html>
                  <html>
                    <head>
                      <meta charset="utf-8">
                      <meta name="viewport" content="width=device-width, initial-scale=1.0">
                      <style>
                        * {
                          box-sizing: border-box;
                        }
                        html, body {
                          margin: 0;
                          padding: 0;
                          width: 100%;
                          overflow-x: hidden;
                        }
                        body {
                          font-family: system-ui, -apple-system, sans-serif;
                          font-size: 14px;
                          line-height: 1.5;
                          color: #333;
                          background: transparent;
                          word-wrap: break-word;
                          overflow-wrap: break-word;
                          max-width: 100%;
                        }
                        img {
                          max-width: 100% !important;
                          height: auto !important;
                          display: block;
                        }
                        a {
                          color: #fca311;
                        }
                        table {
                          max-width: 100% !important;
                          width: auto !important;
                        }
                        td, th {
                          max-width: 100%;
                          overflow-wrap: break-word;
                        }
                        /* Force responsive layout */
                        [width] {
                          width: auto !important;
                          max-width: 100% !important;
                        }
                      </style>
                    </head>
                    <body>
                      ${email.body_html}
                    </body>
                  </html>
                `}
                style={{ height: `${iframeHeight}px` }}
                className="w-full border-0"
                sandbox="allow-same-origin"
                title="Email content"
              />
            ) : email.body_text ? (
              <pre className="whitespace-pre-wrap font-sans text-foreground">
                {email.body_text}
              </pre>
            ) : (
              <p className="text-muted-foreground">{email.snippet}</p>
            )}
          </div>
        </div>
      </ScrollArea>
    </div>
  );
}
