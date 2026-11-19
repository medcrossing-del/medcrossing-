
export const countryCodeOptions = [
  { value: "+1", label: "+1 (US/CA)", country: "United States/Canada" },
  { value: "+92", label: "+92 (PK)", country: "Pakistan" },
  { value: "+44", label: "+44 (UK)", country: "United Kingdom" },
  { value: "+91", label: "+91 (IN)", country: "India" },
  { value: "+61", label: "+61 (AU)", country: "Australia" },
  { value: "+971", label: "+971 (AE)", country: "United Arab Emirates" },
  { value: "+966", label: "+966 (SA)", country: "Saudi Arabia" },
  { value: "+49", label: "+49 (DE)", country: "Germany" },
  { value: "+33", label: "+33 (FR)", country: "France" },
  { value: "+39", label: "+39 (IT)", country: "Italy" },
  { value: "+86", label: "+86 (CN)", country: "China" },
  { value: "+81", label: "+81 (JP)", country: "Japan" },
  { value: "+82", label: "+82 (KR)", country: "South Korea" },
  { value: "+7", label: "+7 (RU)", country: "Russia" },
  { value: "+55", label: "+55 (BR)", country: "Brazil" },
  { value: "+52", label: "+52 (MX)", country: "Mexico" },
  { value: "+34", label: "+34 (ES)", country: "Spain" },
  { value: "+31", label: "+31 (NL)", country: "Netherlands" },
  { value: "+41", label: "+41 (CH)", country: "Switzerland" },
  { value: "+46", label: "+46 (SE)", country: "Sweden" }
];

const DEFAULT_COUNTRY_CODE = "+92";

export const cleanPhoneDigits = (phoneNumber) =>
  String(phoneNumber || "").replace(/\D/g, "");

export const normalizeCountryCode = (
  countryCode,
  fallbackCountryCode = DEFAULT_COUNTRY_CODE,
) => {
  const rawValue = String(countryCode || "").trim();
  const fallbackValue = String(fallbackCountryCode || DEFAULT_COUNTRY_CODE).trim();
  const selectedValue = rawValue || fallbackValue;

  if (!selectedValue) {
    return DEFAULT_COUNTRY_CODE;
  }

  if (selectedValue.startsWith("+")) {
    const digits = selectedValue.slice(1).replace(/\D/g, "");
    return digits ? `+${digits}` : DEFAULT_COUNTRY_CODE;
  }

  const digits = selectedValue.replace(/\D/g, "");
  return digits ? `+${digits}` : DEFAULT_COUNTRY_CODE;
};

const inferCountryCodeFromPhone = (
  phoneNumber,
  fallbackCountryCode = DEFAULT_COUNTRY_CODE,
) => {
  const rawPhone = String(phoneNumber || "").trim();
  if (!rawPhone) {
    return normalizeCountryCode(fallbackCountryCode);
  }

  if (rawPhone.startsWith("+")) {
    const normalizedDigits = rawPhone.slice(1).replace(/\D/g, "");
    const option = countryCodeOptions
      .slice()
      .sort(
        (firstOption, secondOption) =>
          secondOption.value.length - firstOption.value.length,
      )
      .find((countryOption) => {
        const optionDigits = countryOption.value.replace(/\D/g, "");
        return normalizedDigits.startsWith(optionDigits);
      });

    if (option) {
      return option.value;
    }
  }

  const digits = cleanPhoneDigits(rawPhone);
  if (digits.startsWith("92") && digits.length >= 11) {
    return "+92";
  }
  if (digits.startsWith("1") && digits.length >= 11) {
    return "+1";
  }
  if (digits.startsWith("44") && digits.length >= 12) {
    return "+44";
  }

  return normalizeCountryCode(fallbackCountryCode);
};

export const formatPhoneNumber = (
  phoneNumber,
  countryCode,
  fallbackCountryCode = DEFAULT_COUNTRY_CODE,
) => {
  const normalizedCountryCode = normalizeCountryCode(
    countryCode,
    fallbackCountryCode,
  );
  const countryDigits = normalizedCountryCode.replace(/\D/g, "");
  const cleanPhone = cleanPhoneDigits(phoneNumber);

  if (!cleanPhone) {
    return "";
  }

  // Pakistan-friendly formatting: +92 + 0300xxxxxxx => +92300xxxxxxx
  if (countryDigits === "92") {
    if (
      cleanPhone.startsWith("92") &&
      cleanPhone.length >= 11 &&
      cleanPhone.length <= 12
    ) {
      return `+${cleanPhone}`;
    }

    if (cleanPhone.startsWith("0") && cleanPhone.length === 11) {
      return `${normalizedCountryCode}${cleanPhone.slice(1)}`;
    }

    if (cleanPhone.length === 10) {
      return `${normalizedCountryCode}${cleanPhone}`;
    }
  }

  if (
    countryDigits &&
    cleanPhone.startsWith(countryDigits) &&
    cleanPhone.length > countryDigits.length + 6
  ) {
    return `+${cleanPhone}`;
  }

  return `${normalizedCountryCode}${cleanPhone}`;
};

export const splitPhoneNumberForForm = (
  storedPhoneNumber,
  storedCountryCode = "",
  fallbackCountryCode = DEFAULT_COUNTRY_CODE,
) => {
  const resolvedCountryCode = normalizeCountryCode(
    storedCountryCode ||
      inferCountryCodeFromPhone(storedPhoneNumber, fallbackCountryCode),
    fallbackCountryCode,
  );
  const countryDigits = resolvedCountryCode.replace(/\D/g, "");
  const rawPhone = String(storedPhoneNumber || "").trim();
  const cleanStoredPhone = cleanPhoneDigits(rawPhone);

  if (!cleanStoredPhone) {
    return {
      countryCode: resolvedCountryCode,
      localPhone: "",
      phoneNumber: "",
      fullPhoneNumber: "",
    };
  }

  let localPhone = cleanStoredPhone;

  if (rawPhone.startsWith("+")) {
    if (countryDigits && cleanStoredPhone.startsWith(countryDigits)) {
      localPhone = cleanStoredPhone.slice(countryDigits.length);
    }
  } else if (
    countryDigits &&
    cleanStoredPhone.startsWith(countryDigits) &&
    cleanStoredPhone.length > countryDigits.length + 6
  ) {
    localPhone = cleanStoredPhone.slice(countryDigits.length);
  }

  if (countryDigits === "92") {
    if (localPhone.startsWith("92") && localPhone.length >= 11) {
      localPhone = localPhone.slice(2);
    }

    if (localPhone.length === 10 && !localPhone.startsWith("0")) {
      localPhone = `0${localPhone}`;
    }
  }

  const canonicalPhone = formatPhoneNumber(
    localPhone,
    resolvedCountryCode,
    fallbackCountryCode,
  );

  return {
    countryCode: resolvedCountryCode,
    localPhone,
    phoneNumber: canonicalPhone,
    fullPhoneNumber: canonicalPhone,
  };
};

export const buildPhoneProfileData = (
  localPhone,
  countryCode,
  fallbackCountryCode = DEFAULT_COUNTRY_CODE,
) => {
  const resolvedCountryCode = normalizeCountryCode(
    countryCode,
    fallbackCountryCode,
  );
  const localDigits = cleanPhoneDigits(localPhone);
  const canonicalPhone = formatPhoneNumber(
    localDigits,
    resolvedCountryCode,
    fallbackCountryCode,
  );

  return {
    countryCode: resolvedCountryCode,
    localPhone: localDigits,
    phoneNumber: canonicalPhone,
    fullPhoneNumber: canonicalPhone,
  };
};

export const validatePhoneNumber = (phoneNumber, countryCode) => {
  const phoneData = buildPhoneProfileData(phoneNumber, countryCode);
  const cleanPhone = cleanPhoneDigits(phoneData.localPhone);
  const totalDigits = cleanPhoneDigits(phoneData.phoneNumber);
  
  if (!phoneData.countryCode) {
    return { isValid: false, error: "Country code is required" };
  }
  
  if (!cleanPhone || cleanPhone.length < 10) {
    return { isValid: false, error: "Phone number must be at least 10 digits" };
  }
  
  if (totalDigits.length > 15) {
    return { isValid: false, error: "Phone number cannot exceed 15 digits" };
  }
  
  return { isValid: true, formatted: phoneData.phoneNumber };
};

export const validatePassword = (password) => {
  if (!password) {
    return { isValid: false, error: "Password is required" };
  }
  
  if (password.length < 10) {
    return { isValid: false, error: "Password must be at least 10 characters long" };
  }
  
  const hasUppercase = /[A-Z]/.test(password);
  const hasLowercase = /[a-z]/.test(password);
  const hasNumber = /\d/.test(password);
  
  if (!hasUppercase) {
    return { isValid: false, error: "Password must contain at least one uppercase letter" };
  }
  
  if (!hasLowercase) {
    return { isValid: false, error: "Password must contain at least one lowercase letter" };
  }
  
  if (!hasNumber) {
    return { isValid: false, error: "Password must contain at least one number" };
  }
  
  return { isValid: true };
};

export const validateAddress = (address) => {
  if (!address || address.trim().length < 10) {
    return { isValid: false, error: "Address must be at least 10 characters long" };
  }
  
  // Check if address contains basic components
  const hasNumber = /\d/.test(address);
  const hasStreet = address.toLowerCase().includes('street') || 
                   address.toLowerCase().includes('ave') || 
                   address.toLowerCase().includes('road') || 
                   address.toLowerCase().includes('lane') || 
                   address.toLowerCase().includes('blvd') ||
                   address.toLowerCase().includes('drive') ||
                   /\b\d+\b/.test(address); // Has house number
  
  if (!hasNumber && !hasStreet) {
    return { isValid: false, error: "Please provide a complete address with street number/name, city, state, and postal code" };
  }
  
  return { isValid: true };
};
