
// Bootstrap Utility Classes Helper
export const bootstrapClasses = {
  // Spacing
  spacing: {
    margin: {
      small: 'm-1 m-sm-2',
      medium: 'm-2 m-sm-3', 
      large: 'm-3 m-sm-4',
      xLarge: 'm-4 m-sm-5'
    },
    padding: {
      small: 'p-1 p-sm-2',
      medium: 'p-2 p-sm-3',
      large: 'p-3 p-sm-4', 
      xLarge: 'p-4 p-sm-5'
    }
  },

  // Colors matching your theme
  colors: {
    primary: 'text-danger', // For #8C181B
    secondary: 'text-muted',
    background: 'bg-light',
    white: 'bg-white text-dark'
  },

  // Typography
  typography: {
    heading: 'fw-bold fs-1 fs-sm-2',
    subheading: 'fw-semibold fs-3 fs-sm-4',
    body: 'fw-normal fs-5 fs-sm-6',
    small: 'fw-light fs-6'
  },

  // Layout
  layout: {
    container: 'container-fluid container-lg',
    row: 'row g-3 g-sm-4',
    col: {
      full: 'col-12',
      half: 'col-12 col-md-6',
      third: 'col-12 col-md-4',
      quarter: 'col-12 col-sm-6 col-lg-3'
    }
  },

  // Components
  components: {
    card: 'card shadow-sm border-0',
    cardBody: 'card-body p-3 p-sm-4',
    button: {
      primary: 'btn btn-danger px-4 py-2',
      secondary: 'btn btn-outline-danger px-4 py-2',
      large: 'btn btn-danger btn-lg px-5 py-3'
    },
    form: {
      control: 'form-control border-0 shadow-sm',
      group: 'mb-3 mb-sm-4',
      label: 'form-label fw-semibold'
    }
  },

  // Utilities
  utilities: {
    rounded: 'rounded-3',
    shadow: 'shadow-sm',
    border: 'border-0',
    transition: 'transition-all duration-300'
  }
};

// Your existing styles object enhanced with Bootstrap
export const enhancedStyles = {
  heading: { 
    fontFamily: "Gilroy-Bold, sans-serif"
  },
  subheading: { 
    fontFamily: "Gilroy-Medium, sans-serif"
  },
  bold: { 
    fontFamily: "Gilroy-Bold, sans-serif"
  },
  regular: {
    fontFamily: "Gilroy-Regular, sans-serif"
  }
};
