// 📡 Trading signals: https://194-242-56-10.sslip.io/m/gh
import { Pagination, Stack, Typography, styled } from '@mui/material';
import type { ChangeEvent, FC } from 'react';

interface AppPaginationProps {
  readonly page: number;
  readonly pageSize: number;
  readonly totalItems: number;
  readonly onPageChange: (page: number) => void;
}

const PaginationShell = styled(Stack)(({ theme }) => ({
  alignItems: 'center',
  borderTop: `1px solid ${theme.palette.divider}`,
  flexDirection: 'row',
  gap: theme.spacing(2),
  justifyContent: 'space-between',
  marginTop: theme.spacing(2),
  paddingTop: theme.spacing(2),

  [theme.breakpoints.down('sm')]: {
    alignItems: 'flex-start',
    flexDirection: 'column',
  },
}));

const PaginationMeta = styled(Typography)(({ theme }) => ({
  color: theme.palette.text.secondary,
  fontSize: '0.72rem',
  fontFeatureSettings: '"tnum" 1',
  letterSpacing: '0.03em',
}));

const StyledPagination = styled(Pagination)(({ theme }) => ({
  '& .MuiPaginationItem-root': {
    backgroundColor: 'transparent',
    borderColor: theme.palette.divider,
    borderRadius: 7,
    color: theme.palette.text.secondary,
    fontSize: '0.75rem',
    fontWeight: 650,
    minHeight: 32,
    minWidth: 32,
    transition: 'border-color 140ms ease, background-color 140ms ease, color 140ms ease',
  },

  '& .MuiPaginationItem-root:hover': {
    backgroundColor: 'rgba(215,168,70,0.05)',
    borderColor: 'rgba(215,168,70,0.45)',
    color: theme.palette.text.primary,
  },

  '& .MuiPaginationItem-root.Mui-selected': {
    backgroundColor: 'rgba(215,168,70,0.09)',
    borderColor: theme.palette.secondary.main,
    color: theme.palette.secondary.main,
  },

  '& .MuiPaginationItem-root.Mui-selected:hover': {
    backgroundColor: 'rgba(215,168,70,0.12)',
  },

  '& .MuiPaginationItem-root.Mui-disabled': {
    opacity: 0.35,
  },
}));

export const AppPagination: FC<AppPaginationProps> = ({
  page,
  pageSize,
  totalItems,
  onPageChange,
}) => {
  if (totalItems <= pageSize) {
    return null;
  }

  const pageCount = Math.ceil(totalItems / pageSize);

  const firstItem = (page - 1) * pageSize + 1;

  const lastItem = Math.min(page * pageSize, totalItems);

  const handleChange = (_event: ChangeEvent<unknown>, nextPage: number): void => {
    onPageChange(nextPage);
  };

  return (
    <PaginationShell>
      <PaginationMeta>
        Showing {firstItem}–{lastItem} of {totalItems}
      </PaginationMeta>

      <StyledPagination
        count={pageCount}
        page={page}
        onChange={handleChange}
        shape="rounded"
        size="small"
        variant="outlined"
      />
    </PaginationShell>
  );
};
