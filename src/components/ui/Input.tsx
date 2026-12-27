import React, { useState } from 'react';
import { Platform, View, Text, TextInput, TouchableOpacity, TextInputProps, ViewStyle } from 'react-native';
import { Icon, type IconName } from './Icon';
import { createThemedStyles, spacing, useTheme } from '../../theme';

interface InputProps extends TextInputProps {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: IconName;
  isPassword?: boolean;
  containerStyle?: ViewStyle;
  ref?: React.ComponentProps<typeof TextInput>['ref'];
}

export const Input: React.FC<InputProps> = ({
  label,
  helperText,
  error,
  leftIcon,
  isPassword = false,
  containerStyle,
  style,
  ...rest
}) => {
  const styles = useStyles();
  const { colors } = useTheme();
  const [isSecure, setIsSecure] = useState(isPassword);
  const [isFocused, setIsFocused] = useState(false);

  return (
    <View style={[styles.container, containerStyle]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}

      <View
        style={[
          styles.inputWrapper,
          isFocused && styles.inputWrapperFocused,
          error ? styles.inputWrapperError : null,
        ]}
      >
        {leftIcon && (
          <View style={styles.leftIconContainer}>
            <Icon name={leftIcon} color={colors.primaryDark} />
          </View>
        )}

        <TextInput
          style={[styles.input, leftIcon ? styles.inputWithLeftIcon : null, style]}
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isSecure}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          {...rest}
        />

        {isPassword && (
          <TouchableOpacity
            style={styles.rightIconButton}
            onPress={() => setIsSecure(!isSecure)}
            activeOpacity={0.7}
            accessibilityLabel={isSecure ? 'Show password' : 'Hide password'}
          >
            <Icon
              name={isSecure ? 'eye' : 'eye-off'}
              color={colors.primaryDark}
            />
          </TouchableOpacity>
        )}
      </View>

      {helperText && !error ? (
        <Text style={styles.helperText}>{helperText}</Text>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  );
};

const useStyles = createThemedStyles((colors) => ({
  container: {
    marginVertical: 6,
  },
  label: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.primaryDark,
    marginBottom: 8,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 54,
    backgroundColor: colors.surfaceWhite,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.borderLight,
    paddingHorizontal: 16,
  },
  inputWrapperFocused: {
    borderColor: colors.primary,
  },
  inputWrapperError: {
    borderColor: colors.error,
  },
  input: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    fontWeight: '500',
    color: colors.primaryDark,
    paddingVertical: 0,
    // The box around it shows the focus. A browser would not let it get narrower than about 170.
    ...Platform.select({ web: { outlineStyle: 'none', minWidth: 0 } as object }),
  },
  inputWithLeftIcon: {
    paddingLeft: spacing.sm,
  },
  leftIconContainer: {
    marginRight: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  rightIconButton: {
    padding: spacing.xs,
    justifyContent: 'center',
    alignItems: 'center',
  },
  helperText: {
    fontSize: 12,
    color: colors.textHint,
    marginTop: 6,
    marginLeft: 2,
  },
  errorText: {
    fontSize: 12,
    color: colors.error,
    marginTop: 6,
    marginLeft: 2,
  },
}));
