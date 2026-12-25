import React, { useState } from "react";
import type { TextInput } from "react-native";
import { TextField, type TextFieldProps } from "../../design-system";

/**
 * A field for the person's own words. The text is never written back into the
 * field while they type: on a busy phone that write arrives late and eats the
 * last letters. `value` only fills the field when it opens.
 */
export const WordsField = React.forwardRef<TextInput, Omit<TextFieldProps, "value" | "defaultValue"> & { value: string }>(
  ({ value, ...rest }, ref) => {
    const [start] = useState(value);
    return <TextField {...rest} ref={ref} defaultValue={start} />;
  },
);
WordsField.displayName = "WordsField";
