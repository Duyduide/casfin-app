import { useForm } from "@tanstack/react-form";
import {
  ActivityIndicator,
  Button,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { loginSchema } from "@/src/schemas";
import { useLogin } from "@/src/hooks/mutations/use-auth-mutations";

export default function LoginScreen() {
  const { mutate: login, isPending } = useLogin();

  const form = useForm({
    defaultValues: { email: "", password: "" },
    validators: { onChange: loginSchema },
    onSubmit: ({ value }) => login(value),
  });

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Đăng nhập</Text>

      <form.Field name="email">
        {(field) => (
          <View style={styles.field}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={field.state.value}
              onChangeText={field.handleChange}
              onBlur={field.handleBlur}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="email@example.com"
            />
            {field.state.meta.errors[0] && (
              <Text style={styles.error}>
                {String(field.state.meta.errors[0])}
              </Text>
            )}
          </View>
        )}
      </form.Field>

      <form.Field name="password">
        {(field) => (
          <View style={styles.field}>
            <Text style={styles.label}>Mật khẩu</Text>
            <TextInput
              style={styles.input}
              value={field.state.value}
              onChangeText={field.handleChange}
              onBlur={field.handleBlur}
              secureTextEntry
              placeholder="••••••"
            />
            {field.state.meta.errors[0] && (
              <Text style={styles.error}>
                {String(field.state.meta.errors[0])}
              </Text>
            )}
          </View>
        )}
      </form.Field>

      {isPending ? (
        <ActivityIndicator />
      ) : (
        <Button title="Đăng nhập" onPress={form.handleSubmit} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 32 },
  field: { marginBottom: 16 },
  label: { marginBottom: 4, fontWeight: "500" },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  error: { color: "red", fontSize: 12, marginTop: 4 },
});
