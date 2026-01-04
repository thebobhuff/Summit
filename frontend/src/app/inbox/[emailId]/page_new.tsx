'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { EmailDetail } from '@/components/email/EmailDetail';
import { CreateTaskDialog } from '@/components/tasks/CreateTaskDialog';
import { AIDraftInput } from '@/components/email/AIDraftInput';
import { DraftComposer } from '@/components/email/DraftComposer';
import { AttachmentSuggestions } from '@/components/email/AttachmentSuggestions';
import { useEmailDraft } from '@/hooks/useEmailDraft';
import { api } from '@/lib/api';
