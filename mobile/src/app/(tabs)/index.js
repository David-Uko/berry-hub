import { useCallback, useEffect, useState } from 'react';
import { FlatList, Image, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { track } from '../../lib/track';
import { colors, formatPrice, radius, spacing } from '../../lib/theme';
import { EmptyState, Loading, SearchBar } from '../../components/ui';

const SORTS = [
  { key: 'newest', label: 'Newest' },
  { key: 'price_asc', label: 'Cheapest' },
  { key: 'price_desc', label: 'Most expensive' },
];

export default function Catalog() {
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState(null);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    supabase.from('categories').select('id, slug, name').order('sort_order').then(({ data }) => setCategories(data ?? []));
  }, []);

  const load = useCallback(async () => {
    let q = supabase
      .from('products')
      .select('id, name, price_cents, unit, in_stock, image_urls, business:businesses!inner(id, name, city), category:categories(slug)')
      .eq('is_active', true)
      .limit(60);
    if (category) q = q.eq('category_id', category);
    if (query.trim()) q = q.ilike('name', `%${query.trim()}%`);
    if (sort === 'price_asc') q = q.order('price_cents', { ascending: true, nullsFirst: false });
    else if (sort === 'price_desc') q = q.order('price_cents', { ascending: false, nullsFirst: false });
    else q = q.order('created_at', { ascending: false });
    const { data } = await q;
    setProducts(data ?? []);
    setLoading(false);
  }, [category, query, sort]);

  // Debounce typing so we don't query on every keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      load();
      if (query.trim()) track('search', { source: 'catalog' });
    }, 300);
    return () => clearTimeout(t);
  }, [load]);

  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const header = (
    <View style={{ gap: spacing.md, marginBottom: spacing.md }}>
      <SearchBar value={query} onChangeText={setQuery} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        <Chip label="All" active={!category} onPress={() => setCategory(null)} />
        {categories.map((c) => (
          <Chip key={c.id} label={c.name} active={category === c.id} onPress={() => setCategory(c.id)} />
        ))}
      </ScrollView>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
        {SORTS.map((s) => (
          <Chip key={s.key} small label={s.label} active={sort === s.key} onPress={() => setSort(s.key)} />
        ))}
      </ScrollView>
    </View>
  );

  if (loading) return <View style={styles.container}>{header}<Loading /></View>;

  return (
    <FlatList
      style={styles.container}
      contentContainerStyle={{ paddingBottom: 40, flexGrow: 1 }}
      data={products}
      keyExtractor={(p) => p.id}
      numColumns={2}
      columnWrapperStyle={{ gap: spacing.md }}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      ListEmptyComponent={
        <EmptyState
          title={query || category ? 'No matches yet' : 'No products listed yet'}
          body="Fresh products from local farmers, home producers and makers will appear here once sellers start listing."
        />
      }
      renderItem={({ item }) => <ProductCard product={item} />}
    />
  );
}

function ProductCard({ product }) {
  const image = product.image_urls?.[0];
  return (
    <Pressable
      style={styles.card}
      onPress={() => {
        track('product_view', { businessId: product.business.id, productId: product.id, source: 'catalog' });
        router.push({ pathname: '/business/[id]', params: { id: product.business.id, productId: product.id, source: 'catalog' } });
      }}
    >
      <View style={styles.imageWrap}>
        {image ? <Image source={{ uri: image }} style={styles.image} /> : <Ionicons name="leaf-outline" size={28} color={colors.accent} />}
        {!product.in_stock ? <Text style={styles.badge}>Out of stock</Text> : null}
      </View>
      <View style={{ padding: spacing.sm, gap: 2 }}>
        <Text style={styles.name} numberOfLines={1}>{product.name}</Text>
        <Text style={styles.price}>{formatPrice(product.price_cents, product.unit)}</Text>
        <Text style={styles.seller} numberOfLines={1}>{product.business.name}{product.business.city ? ` · ${product.business.city}` : ''}</Text>
      </View>
    </Pressable>
  );
}

function Chip({ label, active, onPress, small }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, small && styles.chipSmall, active && styles.chipActive]}>
      <Text style={[styles.chipText, small && { fontSize: 12 }, active && { color: colors.onPrimary }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  card: { flex: 1, maxWidth: '50%', backgroundColor: colors.card, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, marginBottom: spacing.md, overflow: 'hidden' },
  imageWrap: { aspectRatio: 1, backgroundColor: colors.cardAlt, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  badge: { position: 'absolute', top: 8, left: 8, backgroundColor: colors.text, color: colors.onPrimary, fontSize: 11, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, overflow: 'hidden' },
  name: { color: colors.text, fontWeight: '600', fontSize: 14 },
  price: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  seller: { color: colors.muted, fontSize: 12 },
  chip: { paddingHorizontal: 14, height: 34, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card, justifyContent: 'center' },
  chipSmall: { height: 28, paddingHorizontal: 10 },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.text, fontSize: 13, fontWeight: '600' },
});
