'use client';

import { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Loader2, CheckSquare } from 'lucide-react';
import { useTasks } from '@/hooks/useTasks';

interface CreateTaskDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  emailId?: string;
  emailSubject?: string;
  selectedText?: string;
  onSuccess?: () => void;
}

export function CreateTaskDialog({
  open,
  onOpenChange,
  emailId,
  emailSubject,
  selectedText,
  onSuccess,
}: CreateTaskDialogProps) {
  const { createTask, createTaskFromEmail } = useTasks();

  // Initialize title with email subject or selected text
  const getInitialTitle = () => {
    if (selectedText) {
      // Clean up selected text for title (first 100 chars, no newlines)
      return selectedText.replace(/\s+/g, ' ').slice(0, 100).trim();
    }
    if (emailSubject) {
      return emailSubject;
    }
    return '';
  };

  const [title, setTitle] = useState(getInitialTitle());
  const [description, setDescription] = useState(
    selectedText && selectedText.length > 100 ? selectedText : ''
  );
  const [priority, setPriority] = useState('3');
  const [dueDate, setDueDate] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim()) {
      setError('Title is required');
      return;
    }

    setIsSubmitting(true);
    setError(null);

    try {
      let result;

      if (emailId) {
        result = await createTaskFromEmail({
          email_id: emailId,
          title: title.trim(),
          description: description.trim() || undefined,
          priority: parseInt(priority, 10),
          due_date: dueDate || undefined,
        });
      } else {
        result = await createTask({
          title: title.trim(),
          description: description.trim() || undefined,
          priority: parseInt(priority, 10),
          due_date: dueDate || undefined,
        });
      }

      if (result) {
        // Reset form
        setTitle('');
        setDescription('');
        setPriority('3');
        setDueDate('');
        onOpenChange(false);
        onSuccess?.();
      } else {
        setError('Failed to create task');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Reset form when dialog opens with new values
  const handleOpenChange = (newOpen: boolean) => {
    if (newOpen) {
      setTitle(getInitialTitle());
      setDescription(selectedText && selectedText.length > 100 ? selectedText : '');
      setPriority('3');
      setDueDate('');
      setError(null);
    }
    onOpenChange(newOpen);
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-[500px]">
        <form onSubmit={handleSubmit}>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckSquare className="h-5 w-5" />
              Create Task
            </DialogTitle>
            <DialogDescription>
              {emailId
                ? 'Create a task linked to this email'
                : 'Create a new task'}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            {/* Title */}
            <div className="grid gap-2">
              <Label htmlFor="title">Title</Label>
              <Input
                id="title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Enter task title"
                autoFocus
              />
            </div>

            {/* Description */}
            <div className="grid gap-2">
              <Label htmlFor="description">Description (optional)</Label>
              <Textarea
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Add more details..."
                rows={3}
              />
            </div>

            {/* Priority and Due Date row */}
            <div className="grid grid-cols-2 gap-4">
              {/* Priority */}
              <div className="grid gap-2">
                <Label htmlFor="priority">Priority</Label>
                <Select value={priority} onValueChange={setPriority}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select priority" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="1">1 - Urgent</SelectItem>
                    <SelectItem value="2">2 - High</SelectItem>
                    <SelectItem value="3">3 - Normal</SelectItem>
                    <SelectItem value="4">4 - Low</SelectItem>
                    <SelectItem value="5">5 - Someday</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Due Date */}
              <div className="grid gap-2">
                <Label htmlFor="due-date">Due Date (optional)</Label>
                <Input
                  id="due-date"
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </div>
            </div>

            {/* Error message */}
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              disabled={isSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !title.trim()}
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Task'
              )}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
