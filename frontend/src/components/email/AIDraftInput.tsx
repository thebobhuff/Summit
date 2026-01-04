'use client';

import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sparkles, Send, Loader2, Zap } from 'lucide-react';

interface QuickReply {
  label: string;
  preview: string;
  full_body: string;
}

interface AIDraftInputProps {
  onGenerateDraft: (command: string) => Promise<void>;
  quickReplies?: QuickReply[];
  onQuickReplySelect?: (reply: QuickReply) => void;
  isLoading?: boolean;
  placeholder?: string;
}

const suggestedCommands = [
  { label: 'Confirm', command: 'reply yes, confirm' },
  { label: 'Decline', command: 'politely decline' },
  { label: 'Schedule', command: 'propose meeting times' },
  { label: 'Follow up', command: 'request an update' },
  { label: 'Acknowledge', command: 'acknowledge receipt' },
  { label: 'Thank', command: 'thank them for this' },
];

export function AIDraftInput({
  onGenerateDraft,
  quickReplies = [],
  onQuickReplySelect,
  isLoading = false,
  placeholder = "Type a command like 'reply yes' or 'decline politely'...",
}: AIDraftInputProps) {
  const [command, setCommand] = useState('');
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (command.trim() && !isLoading) {
      await onGenerateDraft(command.trim());
      setCommand('');
    }
  };

  const handleQuickCommand = async (cmd: string) => {
    setCommand(cmd);
    await onGenerateDraft(cmd);
    setCommand('');
    setShowSuggestions(false);
  };

  const handleQuickReply = (reply: QuickReply) => {
    if (onQuickReplySelect) {
      onQuickReplySelect(reply);
    }
  };

  return (
    <div className="space-y-3">
      {/* Quick replies from AI */}
      {quickReplies.length > 0 && (
        <div className="flex flex-wrap gap-2">
          <span className="flex items-center text-xs text-muted-foreground">
            <Zap className="mr-1 h-3 w-3" />
            Quick replies:
          </span>
          {quickReplies.map((reply, index) => (
            <Button
              key={index}
              variant="outline"
              size="sm"
              onClick={() => handleQuickReply(reply)}
              className="h-7 text-xs"
              title={reply.preview}
            >
              {reply.label}
            </Button>
          ))}
        </div>
      )}

      {/* Command input */}
      <form onSubmit={handleSubmit} className="flex gap-2">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3">
            <Sparkles className="h-4 w-4 text-accent" />
          </div>
          <Input
            ref={inputRef}
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            onFocus={() => setShowSuggestions(true)}
            onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
            placeholder={placeholder}
            className="pl-9"
            disabled={isLoading}
          />
        </div>
        <Button
          type="submit"
          disabled={!command.trim() || isLoading}
          className="bg-accent hover:bg-accent/90"
        >
          {isLoading ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
        </Button>
      </form>

      {/* Suggested commands */}
      {showSuggestions && !command && (
        <div className="flex flex-wrap gap-2">
          <span className="text-xs text-muted-foreground">Try:</span>
          {suggestedCommands.map((suggestion) => (
            <Button
              key={suggestion.command}
              variant="ghost"
              size="sm"
              onClick={() => handleQuickCommand(suggestion.command)}
              className="h-6 px-2 text-xs"
              disabled={isLoading}
            >
              {suggestion.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}
