import React from 'react';
import { CustomerDebtStatus } from '../../data/models';
import { getStatusBadgeDetails } from '../../features/logic/debtStatus';
import { Badge } from '../../components/ui/badge';

interface StatusBadgeProps {
  status: CustomerDebtStatus;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const details = getStatusBadgeDetails(status);

  return (
    <Badge
      variant="outline"
      className={`h-auto gap-1.5 rounded-full border font-medium ${
        details.bgColor
      } ${size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${details.dotColor}`} />
      <span>{details.label}</span>
    </Badge>
  );
};
