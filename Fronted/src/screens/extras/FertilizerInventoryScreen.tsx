import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, FlatList, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SHADOWS } from '../../constants/colors';
import { extrasService } from '../../services/extrasService';
import { extractApiError } from '../../services/api';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { EmptyState } from '../../components/common/EmptyState';

export const FertilizerInventoryScreen: React.FC = () => {
  const [items, setItems] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [qty, setQty] = useState('100');
  const [price, setPrice] = useState('1350');
  const [supplier, setSupplier] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    try {
      const data = await extrasService.listInventory();
      setItems(data);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleAdd = async () => {
    if (!name.trim() || !supplier.trim()) {
      Alert.alert('Validation', 'Enter Fertilizer Name and Supplier.');
      return;
    }
    setSaving(true);
    try {
      await extrasService.createInventory({
        fertilizer_name: name.trim(),
        stock_quantity_kg: parseFloat(qty) || 0,
        purchase_price_inr: parseFloat(price) || 0,
        supplier: supplier.trim(),
        purchase_date: new Date().toISOString().slice(0, 10),
        usage_notes: notes.trim() || undefined,
      });
      setName('');
      setSupplier('');
      setNotes('');
      await load();
    } catch (err) {
      Alert.alert('Error', extractApiError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await extrasService.deleteInventory(id);
    await load();
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Fertilizer Inventory" subtitle="Stock & Purchase Log" />
      <FlatList
        data={items}
        keyExtractor={(i) => String(i.inventory_id)}
        contentContainerStyle={{ padding: 14, paddingBottom: 40 }}
        ListHeaderComponent={
          <View style={[styles.formCard, SHADOWS.card]}>
            <Text style={styles.formTitle}>Add Fertilizer Stock</Text>
            <CustomInput label="Fertilizer Name *" value={name} onChangeText={setName} placeholder="e.g. Zinc Sulphate" />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><CustomInput label="Quantity (kg)" value={qty} onChangeText={setQty} keyboardType="decimal-pad" /></View>
              <View style={{ flex: 1 }}><CustomInput label="Price (₹)" value={price} onChangeText={setPrice} keyboardType="decimal-pad" /></View>
            </View>
            <CustomInput label="Supplier *" value={supplier} onChangeText={setSupplier} placeholder="e.g. IFFCO Kendra" />
            <CustomInput label="Usage Notes" value={notes} onChangeText={setNotes} placeholder="Crop / basal dose notes" />
            <CustomButton title="Add Stock Entry" onPress={handleAdd} loading={saving} />
          </View>
        }
        ListEmptyComponent={<EmptyState title="No Inventory Logged" />}
        renderItem={({ item }) => (
          <View style={[styles.card, SHADOWS.card]}>
            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{item.fertilizer_name}</Text>
                <Text style={styles.meta}>
                  Stock: {item.stock_quantity_kg} kg • ₹{item.purchase_price_inr} • {item.supplier}
                </Text>
                <Text style={styles.meta}>Purchased: {item.purchase_date} {item.usage_notes ? `• ${item.usage_notes}` : ''}</Text>
              </View>
              <TouchableOpacity onPress={() => handleDelete(item.inventory_id)}>
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          </View>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  formCard: { backgroundColor: COLORS.white, borderRadius: 16, padding: 14, marginBottom: 14, borderWidth: 1, borderColor: COLORS.border },
  formTitle: { fontSize: 15, fontWeight: '800', color: COLORS.primary, marginBottom: 8 },
  card: { backgroundColor: COLORS.white, borderRadius: 12, padding: 14, marginBottom: 8, borderWidth: 1, borderColor: COLORS.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontSize: 14, fontWeight: '700', color: COLORS.primary },
  meta: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
});
