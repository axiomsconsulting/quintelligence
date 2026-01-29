import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Trash2,
  MoreVertical,
  AlertTriangle,
  Loader2,
  Shield,
} from 'lucide-react';
import { useRolePermissions } from '@/hooks/useRolePermissions';

interface DeleteButtonProps {
  itemId: string;
  itemName: string;
  onDelete: (id: string) => Promise<void>;
  disabled?: boolean;
  size?: 'sm' | 'default' | 'icon';
}

export function DeleteButton({ itemId, itemName, onDelete, disabled, size = 'icon' }: DeleteButtonProps) {
  const [isDeleting, setIsDeleting] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { canPerformDestructiveActions } = useRolePermissions();

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await onDelete(itemId);
      setConfirmOpen(false);
    } catch (error) {
      console.error('Delete error:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  if (!canPerformDestructiveActions) {
    return (
      <Button
        variant="ghost"
        size={size}
        disabled
        title="Admin permission required"
        className="text-muted-foreground"
      >
        <Trash2 className="h-4 w-4" />
      </Button>
    );
  }

  return (
    <>
      <Button
        variant="ghost"
        size={size}
        onClick={() => setConfirmOpen(true)}
        disabled={disabled || isDeleting}
        className="text-destructive hover:text-destructive hover:bg-destructive/10"
      >
        {isDeleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
      </Button>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Confirm Deletion
            </DialogTitle>
            <DialogDescription>
              Are you sure you want to delete <strong>{itemName}</strong>? This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={isDeleting}>
              {isDeleting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Trash2 className="h-4 w-4 mr-1" />}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

interface BulkDeleteControlsProps {
  selectedIds: string[];
  totalCount: number;
  itemType: string;
  onDeleteSelected: () => Promise<void>;
  onDeleteAll: () => Promise<void>;
  onClearSelection: () => void;
}

export function BulkDeleteControls({
  selectedIds,
  totalCount,
  itemType,
  onDeleteSelected,
  onDeleteAll,
  onClearSelection,
}: BulkDeleteControlsProps) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [deleteType, setDeleteType] = useState<'selected' | 'all'>('selected');
  const [confirmationText, setConfirmationText] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);
  const { canPerformDestructiveActions } = useRolePermissions();

  if (!canPerformDestructiveActions) return null;

  const expectedConfirmation = deleteType === 'all' ? `DELETE ALL ${itemType.toUpperCase()}` : 'DELETE SELECTED';
  const canConfirm = confirmationText === expectedConfirmation;
  const count = deleteType === 'all' ? totalCount : selectedIds.length;

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      if (deleteType === 'all') {
        await onDeleteAll();
      } else {
        await onDeleteSelected();
      }
      setConfirmOpen(false);
      setConfirmationText('');
      onClearSelection();
    } catch (error) {
      console.error('Bulk delete error:', error);
    } finally {
      setIsDeleting(false);
    }
  };

  const openConfirmDialog = (type: 'selected' | 'all') => {
    setDeleteType(type);
    setConfirmationText('');
    setConfirmOpen(true);
  };

  return (
    <>
      <div className="flex items-center gap-2">
        {selectedIds.length > 0 && (
          <>
            <Badge variant="secondary">{selectedIds.length} selected</Badge>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => openConfirmDialog('selected')}
            >
              <Trash2 className="h-4 w-4 mr-1" />
              Delete Selected
            </Button>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearSelection}
            >
              Clear
            </Button>
          </>
        )}
        
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm">
              <MoreVertical className="h-4 w-4 mr-1" />
              Actions
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem
              onClick={() => openConfirmDialog('selected')}
              disabled={selectedIds.length === 0}
              className="text-destructive"
            >
              <Trash2 className="h-4 w-4 mr-2" />
              Delete Selected ({selectedIds.length})
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => openConfirmDialog('all')}
              disabled={totalCount === 0}
              className="text-destructive"
            >
              <AlertTriangle className="h-4 w-4 mr-2" />
              Delete All ({totalCount})
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Confirm Bulk Deletion
            </DialogTitle>
            <DialogDescription>
              You are about to delete <strong>{count} {itemType}</strong>. This action is permanent and cannot be undone.
            </DialogDescription>
          </DialogHeader>

          <Alert variant="destructive">
            <Shield className="h-4 w-4" />
            <AlertTitle>Critical Warning</AlertTitle>
            <AlertDescription>
              {deleteType === 'all'
                ? `All ${totalCount} ${itemType} will be permanently deleted from the database.`
                : `${selectedIds.length} selected ${itemType} will be permanently deleted.`}
            </AlertDescription>
          </Alert>

          <div className="space-y-2">
            <Label>
              Type <span className="font-mono text-destructive">{expectedConfirmation}</span> to confirm:
            </Label>
            <Input
              value={confirmationText}
              onChange={(e) => setConfirmationText(e.target.value)}
              placeholder={expectedConfirmation}
              className={canConfirm ? 'border-destructive' : ''}
            />
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={handleDelete}
              disabled={!canConfirm || isDeleting}
            >
              {isDeleting ? <Loader2 className="h-4 w-4 mr-1 animate-spin" /> : <Trash2 className="h-4 w-4 mr-1" />}
              Delete {count} {itemType}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

// Checkbox for row selection
interface SelectCheckboxProps {
  id: string;
  selected: boolean;
  onSelect: (id: string, selected: boolean) => void;
}

export function SelectCheckbox({ id, selected, onSelect }: SelectCheckboxProps) {
  return (
    <Checkbox
      checked={selected}
      onCheckedChange={(checked) => onSelect(id, checked === true)}
      onClick={(e) => e.stopPropagation()}
    />
  );
}

// Select all checkbox for table headers
interface SelectAllCheckboxProps {
  allIds: string[];
  selectedIds: string[];
  onSelectAll: (ids: string[]) => void;
  onClearAll: () => void;
}

export function SelectAllCheckbox({ allIds, selectedIds, onSelectAll, onClearAll }: SelectAllCheckboxProps) {
  const allSelected = allIds.length > 0 && allIds.every(id => selectedIds.includes(id));
  const someSelected = selectedIds.length > 0 && !allSelected;

  const handleChange = () => {
    if (allSelected) {
      onClearAll();
    } else {
      onSelectAll(allIds);
    }
  };

  return (
    <Checkbox
      checked={allSelected}
      // @ts-ignore - indeterminate is a valid prop
      data-state={someSelected ? 'indeterminate' : allSelected ? 'checked' : 'unchecked'}
      onCheckedChange={handleChange}
    />
  );
}
