/**
 * Helper pagination yang backward-compatible:
 * - Jika query `page` atau `limit` tidak dikirim, endpoint tetap mengembalikan array penuh seperti semula.
 * - Jika dikirim, query dibatasi dengan LIMIT/OFFSET dan header X-Page, X-Limit, X-Total-Count diset.
 */
export const parsePagination = (queryParams = {}, { defaultLimit = 50, maxLimit = 200 } = {}) => {
  const hasPage = queryParams.page !== undefined && queryParams.page !== '';
  const hasLimit = queryParams.limit !== undefined && queryParams.limit !== '';
  if (!hasPage && !hasLimit) {
    return { enabled: false, page: 1, limit: defaultLimit, offset: 0 };
  }

  const rawPage = Number(queryParams.page ?? 1);
  const rawLimit = Number(queryParams.limit ?? defaultLimit);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit =
    Number.isInteger(rawLimit) && rawLimit >= 1
      ? Math.min(rawLimit, maxLimit)
      : defaultLimit;

  return {
    enabled: true,
    page,
    limit,
    offset: (page - 1) * limit,
  };
};

export const applyPaginationHeaders = (res, { page, limit, total }) => {
  res.set('X-Page', String(page));
  res.set('X-Limit', String(limit));
  res.set('X-Total-Count', String(total));
};
