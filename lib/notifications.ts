export type NotificationRecord = {
  id: string;
  type: string;
  message: string;
  related_id?: string | null;
  is_read?: boolean;
  created_at?: string;
};

export function getNotificationDestination(notification: Pick<NotificationRecord, 'type'>) {
  switch (notification.type) {
    case 'contributor_approved':
    case 'contributor_rejected':
      return '/contributor/apply';
    case 'question_approved':
    case 'question_rejected':
    case 'question_needs_reapproval':
      return '/contributor/questions/new';
    case 'question_access_requested':
      return '/contributor/access';
    case 'question_access_approved':
    case 'question_access_rejected':
    case 'question_access_revoked':
      return '/';
    default:
      return '/notifications';
  }
}
