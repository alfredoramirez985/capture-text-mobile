import { API_URL } from '@env';
import { getAccessToken } from '@utils/tokenStorage';

// ─── Auth Endpoints (public – no token needed) ──────────────────────────────

export const loginUser = async (email: string, password: string) => {
  try {
    const response = await fetch(`${API_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || 'Login failed');
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
};

export const registerUser = async (name: string, email: string, password: string) => {
  try {
    const response = await fetch(`${API_URL}/api/v1/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ name, email, password }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.detail || 'Registration failed');
    }

    return await response.json();
  } catch (error) {
    throw error;
  }
};

// ─── Protected Endpoints (Bearer token attached) ────────────────────────────

export const uploadImageForOCR = async (imageUri: string, mimeType: string) => {
  try {
    // Retrieve the stored access token
    const accessToken = await getAccessToken();

    if (!accessToken) {
      throw new Error('Not authenticated. Please log in again.');
    }

    const formData = new FormData();

    // Extract filename from URI, or create a default one
    const filename = imageUri.split('/').pop() || 'photo.jpg';

    // Append the file to FormData using the exact key your FastAPI expects ('file')
    formData.append('file', {
      uri: imageUri,
      type: mimeType || 'image/jpeg',
      name: filename,
    } as any);

    const response = await fetch(`${API_URL}/api/v1/ocr/extract-text`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      // React Native fetch handles multipart/form-data boundary automatically when body is FormData
      body: formData,
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));

      // If the token is expired / invalid, surface a clear message
      if (response.status === 401) {
        throw new Error('Session expired. Please log in again.');
      }

      throw new Error(errorData.detail || 'Upload failed');
    }

    // Returns the OCRResponse model from your backend
    return await response.json();
  } catch (error) {
    throw error;
  }
};
