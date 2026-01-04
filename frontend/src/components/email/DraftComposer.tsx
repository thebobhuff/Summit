'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Send,
  X,
  Sparkles,
  ChevronDown,
  Loader2,
  RefreshCw,
  Save,
} from 'lucide-react';
import { getDraftPreservationService } from '@/lib/session';

interface Draft {
  id: string;
  subject: string;
  body: string;
  tone?: string;
}

interface DraftComposerProps {
  draft: Draft;
  replyToSubject?: string;
  replyToFrom?: string;
  replyToThreadId?: string;
  isRefining?: boolean;
  /** Enable auto-save for session expiration recovery */
  enableAutoSave?: boolean;
  /** Auto-save interval in ms (default: 30000) */
  autoSaveIntervalMs?: number;
  onSubjectChange: (subject: string) => void;
  onBodyChange: (body: string) => void;
  onAdjustTone: (tone: 'formal' | 'casual' | 'shorter' | 'longer' | 'urgent') => void;
  onRefine: (feedback: string) => void;
  onSend: () => void;
  onDiscard: () => void;
  onSave?: () => void;
}

const toneOptions = [
  { value: 'formal' as const, label: 'More Formal', icon: '📝' },
  { value: 'casual' as const, label: 'More Casual', icon: '😊' },
  { value: 'shorter' as const, label: 'Make Shorter', icon: '✂️' },
  { value: 'longer' as const, label: 'Add Details', icon: '📖' },
  { value: 'urgent' as const, label: 'Add Urgency', icon: '⚡' },
];

export function DraftComposer({
  draft,
  replyToSubject,
  replyToFrom,
  replyToThreadId,
  isRefining = false,
  enableAutoSave = true,
  autoSaveIntervalMs = 30000,
  onSubjectChange,
  onBodyChange,
  onAdjustTone,
  onRefine,
  onSend,
  onDiscard,
  onSave,
}: DraftComposerProps) {
  const [localSubject, setLocalSubject] = useState(draft.subject);
  const [localBody, setLocalBody] = useState(draft.body);
  const [refineInput, setRefineInput] = useState('');
  const [showRefineInput, setShowRefineInput] = useState(false);
  const autoSaveCleanupRef = useRef<(() => void) | null>(null);

  // Get current draft content for auto-save
  const getCurrentContent = useCallback(() => {
    return {
      id: draft.id,
      subject: localSubject,
      body: localBody,
      tone: draft.tone,
    };
  }, [draft.id, draft.tone, localSubject, localBody]);

  // Update local state when draft changes
  useEffect(() => {
    setLocalSubject(draft.subject);
    setLocalBody(draft.body);
  }, [draft.subject, draft.body]);

  // Set up auto-save for session expiration recovery
  useEffect(() => {
    if (!enableAutoSave) return;

    const draftService = getDraftPreservationService();

    // Start auto-save with the current content getter
    autoSaveCleanupRef.current = draftService.startAutoSave(
      `email-draft-${draft.id}`,
      'email',
      getCurrentContent,
      autoSaveIntervalMs,
      {
        replyToSubject,
        replyToFrom,
        replyToThreadId,
      }
    );

    // Cleanup on unmount or when draft changes
    return () => {
      if (autoSaveCleanupRef.current) {
        autoSaveCleanupRef.current();
        autoSaveCleanupRef.current = null;
      }

      // Remove the draft when component unmounts (unless session expired)
      // The draft will be preserved if session expires
      draftService.removeDraft(`email-draft-${draft.id}`);
    };
  }, [draft.id, enableAutoSave, autoSaveIntervalMs, getCurrentContent, replyToSubject, replyToFrom, replyToThreadId]);

  const handleSubjectBlur = () => {
    if (localSubject !== draft.subject) {
      onSubjectChange(localSubject);
    }
  };

  const handleBodyBlur = () => {
    if (localBody !== draft.body) {
      onBodyChange(localBody);
    }
  };

  const handleRefineSubmit = () => {
    if (refineInput.trim()) {
      onRefine(refineInput.trim());
      setRefineInput('');
      setShowRefineInput(false);
    }
  };

  return (
    <Card className="border-accent/20 bg-accent/5">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-accent" />
            AI Draft
            {draft.tone && (
              <span className="rounded bg-accent/10 px-2 py-0.5 text-xs capitalize text-accent-foreground">
                {draft.tone}
              </span>
            )}
          </CardTitle>
          <div className="flex items-center gap-1">
            {/* Tone adjustment dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm" disabled={isRefining}>
                  Adjust Tone
                  <ChevronDown className="ml-1 h-3 w-3" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                {toneOptions.map((option) => (
                  <DropdownMenuItem
                    key={option.value}
                    onClick={() => onAdjustTone(option.value)}
                  >
                    <span className="mr-2">{option.icon}</span>
                    {option.label}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            {/* Refine button */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowRefineInput(!showRefineInput)}
              disabled={isRefining}
            >
              <RefreshCw className="mr-1 h-3 w-3" />
              Refine
            </Button>
          </div>
        </div>

        {/* Reply context */}
        {replyToFrom && (
          <p className="mt-1 text-xs text-muted-foreground">
            Replying to: {replyToFrom}
            {replyToSubject && ` - ${replyToSubject}`}
          </p>
        )}
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Refine input */}
        {showRefineInput && (
          <div className="flex gap-2 rounded-lg bg-background p-2">
            <Input
              value={refineInput}
              onChange={(e) => setRefineInput(e.target.value)}
              placeholder="Tell me how to improve this draft..."
              onKeyDown={(e) => e.key === 'Enter' && handleRefineSubmit()}
              disabled={isRefining}
            />
            <Button
              size="sm"
              onClick={handleRefineSubmit}
              disabled={!refineInput.trim() || isRefining}
            >
              {isRefining ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                'Apply'
              )}
            </Button>
          </div>
        )}

        {/* Loading overlay */}
        {isRefining && (
          <div className="flex items-center gap-2 text-sm text-accent">
            <Loader2 className="h-4 w-4 animate-spin" />
            Refining your draft...
          </div>
        )}

        {/* Subject */}
        <div className="space-y-1">
          <Label htmlFor="draft-subject" className="text-xs text-muted-foreground">
            Subject
          </Label>
          <Input
            id="draft-subject"
            value={localSubject}
            onChange={(e) => setLocalSubject(e.target.value)}
            onBlur={handleSubjectBlur}
            className="bg-background"
          />
        </div>

        {/* Body */}
        <div className="space-y-1">
          <Label htmlFor="draft-body" className="text-xs text-muted-foreground">
            Message
          </Label>
          <Textarea
            id="draft-body"
            value={localBody}
            onChange={(e) => setLocalBody(e.target.value)}
            onBlur={handleBodyBlur}
            rows={8}
            className="bg-background"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-between pt-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={onDiscard}
            className="text-muted-foreground"
          >
            <X className="mr-1 h-4 w-4" />
            Discard
          </Button>

          <div className="flex gap-2">
            {onSave && (
              <Button variant="outline" size="sm" onClick={onSave}>
                <Save className="mr-1 h-4 w-4" />
                Save
              </Button>
            )}
            <Button
              size="sm"
              onClick={onSend}
              className="bg-primary hover:bg-primary/90"
            >
              <Send className="mr-1 h-4 w-4" />
              Send
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
