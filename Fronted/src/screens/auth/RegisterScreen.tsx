import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Alert } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { COLORS } from '../../constants/colors';
import { authService } from '../../services/authService';
import { extractApiError } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { CustomHeader } from '../../components/common/CustomHeader';
import { CustomInput } from '../../components/common/CustomInput';
import { CustomButton } from '../../components/common/CustomButton';
import { SelectPicker } from '../../components/common/SelectPicker';

const schema = z
  .object({
    full_name: z.string().min(2, 'Enter full name'),
    email: z.string().email('Enter valid email'),
    phone: z.string().min(10, 'Enter 10-digit mobile number'),
    password: z.string().min(6, 'Minimum 6 characters'),
    confirmPassword: z.string().min(6, 'Confirm your password'),
    state: z.string().min(2, 'State required'),
    district: z.string().min(2, 'District required'),
    village: z.string().min(2, 'Village required'),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

export const RegisterScreen: React.FC<{ navigation: any }> = () => {
  const setSession = useAuthStore((s) => s.setSession);
  const [role, setRole] = useState<'farmer' | 'agronomist' | 'admin'>('farmer');
  const [loading, setLoading] = useState(false);

  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      state: 'Uttar Pradesh',
      district: '',
      village: '',
    },
  });

  const onSubmit = async (values: FormValues) => {
    setLoading(true);
    try {
      const res = await authService.register({
        full_name: values.full_name,
        email: values.email,
        phone: values.phone,
        password: values.password,
        state: values.state,
        district: values.district,
        village: values.village,
        role,
      });
      await setSession(res.access_token, res.user);
    } catch (err) {
      Alert.alert('Registration Failed', extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <CustomHeader title="Create Account" subtitle="AgroDB AI Advisor Registration" />
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <SelectPicker
          label="User Role"
          selectedValue={role}
          onSelect={(v) => setRole(v as any)}
          options={[
            { label: 'Farmer', value: 'farmer' },
            { label: 'Agronomist', value: 'agronomist' },
            { label: 'Admin', value: 'admin' },
          ]}
        />

        {(
          [
            ['full_name', 'Full Name', 'person-outline', 'e.g. Rajesh Kumar'],
            ['email', 'Email ID', 'mail-outline', 'rajesh@example.com'],
            ['phone', 'Mobile Number', 'call-outline', '9876543210'],
            ['state', 'State', 'location-outline', 'Madhya Pradesh'],
            ['district', 'District', 'map-outline', 'Sehore'],
            ['village', 'Village', 'home-outline', 'Bilkisganj'],
          ] as const
        ).map(([name, label, icon, placeholder]) => (
          <Controller
            key={name}
            control={control}
            name={name}
            render={({ field: { onChange, value } }) => (
              <CustomInput
                label={label}
                value={value}
                onChangeText={onChange}
                leftIcon={icon}
                placeholder={placeholder}
                keyboardType={name === 'phone' ? 'phone-pad' : name === 'email' ? 'email-address' : 'default'}
                autoCapitalize={name === 'email' ? 'none' : 'words'}
                error={errors[name]?.message}
              />
            )}
          />
        ))}

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, value } }) => (
            <CustomInput
              label="Password"
              value={value}
              onChangeText={onChange}
              isPassword
              leftIcon="lock-closed-outline"
              error={errors.password?.message}
            />
          )}
        />
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, value } }) => (
            <CustomInput
              label="Confirm Password"
              value={value}
              onChangeText={onChange}
              isPassword
              leftIcon="lock-closed-outline"
              error={errors.confirmPassword?.message}
            />
          )}
        />

        <CustomButton title="Register & Continue" onPress={handleSubmit(onSubmit)} loading={loading} />
        <Text style={styles.note}>All accounts connect directly to the FastAPI MongoDB backend.</Text>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  scroll: { padding: 16, paddingBottom: 40 },
  note: { textAlign: 'center', fontSize: 12, color: COLORS.textMuted, marginTop: 12 },
});
