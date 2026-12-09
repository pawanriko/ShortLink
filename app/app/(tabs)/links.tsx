/**
 * My Links: search, status filter, sort, per-link actions, pagination
 * (10 per page), delete confirm, empty states.
 */
import React, { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { router } from 'expo-router';
import type { LinkItem } from '../../src/data/mock';
import { CreateLinkModal, DeleteConfirm, QrPanel } from '../../src/components/LinkModals';
import { useApp, useTheme } from '../../src/store';
import { expiryLabel, formatDate, formatNumber, shortUrl } from '../../src/lib/format';
import { Badge, Btn, Card, ChipRow, CopyBtn, EmptyState, Field, ScreenScroll, Skeleton, T } from '../../src/components/ui';

const PAGE_SIZE = 10;

export default function Links() {
  const { colors } = useTheme();
  const { links, linksLoading } = useApp();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [sort, setSort] = useState('Newest');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(false);
  const [editing, setEditing] = useState<LinkItem | null>(null);
  const [qrLink, setQrLink] = useState<LinkItem | null>(null);
  const [deleting, setDeleting] = useState<LinkItem | null>(null);
  const [loading, setLoading] = useState(true);

  React.useEffect(() => {
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = links.filter((l) => {
      const matchesQuery =
        !q || l.title.toLowerCase().includes(q) || l.shortCode.toLowerCase().includes(q) || l.destination.toLowerCase().includes(q);
      const matchesStatus = status === 'All' || (status === 'Active' ? l.status === 'active' : l.status === 'expired');
      return matchesQuery && matchesStatus;
    });
    if (sort === 'Most clicks') list = [...list].sort((a, b) => b.clicks - a.clicks);
    else if (sort === 'Title A-Z') list = [...list].sort((a, b) => a.title.localeCompare(b.title));
    else list = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return list;
  }, [links, query, status, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageLinks = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const showSkeleton = loading || linksLoading;

  return (
    <ScreenScroll>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <T size={24} weight="semibold">
          My Links
        </T>
        <Btn label="New link" onPress={() => setCreateOpen(true)} />
      </View>

      <Card>
        <Field label="Search" value={query} onChangeText={(v) => { setQuery(v); setPage(1); }} placeholder="Search by title, short code, or destination" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16, alignItems: 'flex-start' }}>
          <View>
            <T size={14} weight="medium" style={{ marginBottom: 4 }}>
              Status
            </T>
            <ChipRow options={['All', 'Active', 'Expired']} value={status} onChange={(v) => { setStatus(v); setPage(1); }} ariaLabel="Status filter" />
          </View>
          <View>
            <T size={14} weight="medium" style={{ marginBottom: 4 }}>
              Sort
            </T>
            <ChipRow options={['Newest', 'Most clicks', 'Title A-Z']} value={sort} onChange={setSort} ariaLabel="Sort" />
          </View>
        </View>
      </Card>

      {showSkeleton ? (
        <View style={{ gap: 8 }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={76} />
          ))}
        </View>
      ) : links.length === 0 ? (
        <EmptyState title="No links yet. Create your first short link." actionLabel="New link" onAction={() => setCreateOpen(true)} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title={`No links match '${query.trim()}'. Clear the search to see all links.`}
          actionLabel="Clear search"
          onAction={() => {
            setQuery('');
            setStatus('All');
            setPage(1);
          }}
        />
      ) : (
        <View style={{ gap: 12 }}>
          {pageLinks.map((l) => (
            <Card key={l.id} pad={14}>
              <Pressable
                accessibilityRole="link"
                accessibilityLabel={`Open analytics for ${shortUrl(l.shortCode)}`}
                onPress={() => router.push(`/links/${l.shortCode}` as never)}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                  <View style={{ flex: 1 }}>
                    <T size={16} mono weight="bold">
                      {shortUrl(l.shortCode)}
                    </T>
                    <T size={14} weight="medium" style={{ marginTop: 2 }}>
                      {l.title}
                    </T>
                    <T size={12} color={colors.secondary} numberOfLines={1}>
                      {l.destination}
                    </T>
                    <View style={{ flexDirection: 'row', gap: 12, marginTop: 6, flexWrap: 'wrap' }}>
                      <T size={12} color={colors.secondary}>
                        {`${formatNumber(l.clicks)} clicks`}
                      </T>
                      <T size={12} color={colors.secondary}>
                        {`Created ${formatDate(l.createdAt)}`}
                      </T>
                      <T size={12} color={colors.secondary}>
                        {expiryLabel(l.expiresAt)}
                      </T>
                    </View>
                  </View>
                  <Badge status={l.status} />
                </View>
              </Pressable>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                <CopyBtn text={shortUrl(l.shortCode)} small />
                <Btn label="QR" variant="secondary" small onPress={() => setQrLink(l)} />
                <Btn label="Edit" variant="secondary" small onPress={() => setEditing(l)} />
                <Btn label="Delete" variant="danger" small onPress={() => setDeleting(l)} />
              </View>
            </Card>
          ))}
        </View>
      )}

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Btn label="Previous" variant="secondary" small disabled={safePage <= 1} disabledReason={safePage <= 1 ? 'You are on the first page.' : undefined} onPress={() => setPage((p) => Math.max(1, p - 1))} />
        <T size={14} color={colors.secondary}>
          {`Page ${safePage} of ${totalPages}`}
        </T>
        <Btn label="Next" variant="secondary" small disabled={safePage >= totalPages} disabledReason={safePage >= totalPages ? 'There are no more pages.' : undefined} onPress={() => setPage((p) => Math.min(totalPages, p + 1))} />
      </View>

      {createOpen ? <CreateLinkModal visible onClose={() => setCreateOpen(false)} /> : null}
      {editing ? <CreateLinkModal visible onClose={() => setEditing(null)} editing={editing} /> : null}
      {qrLink ? <QrPanel visible={qrLink !== null} onClose={() => setQrLink(null)} shortCode={qrLink.shortCode} /> : null}
      <DeleteConfirm
        visible={deleting !== null}
        onClose={() => setDeleting(null)}
        link={deleting}
        onDeleted={() => setDeleting(null)}
      />
    </ScreenScroll>
  );
}
