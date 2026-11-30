// src/_api/submitForm.ts

import { Request } from '../../payload/payload-types'; // Adjust the path as necessary
import { GRAPHQL_API_URL } from "./shared";

if (!GRAPHQL_API_URL) {
  throw new Error("NEXT_PUBLIC_SERVER_URL not found");
}

const CREATE_REQUEST_MUTATION = `
  mutation CreateRequest($input: mutationRequestInput!) {
    createRequest(data: $input) {
      id
      firstName
      lastName
      phone
      email
      message
      productLink
    }
  }
`;
interface  mutationRequestInput {
  firstName: String;
  lastName: String;
  phone: String;
  email: String;
  message: String;
  productLink: String;
}

export async function submitForm(input: mutationRequestInput): Promise<Request> {
  try {
    const apiUrl = typeof window !== "undefined" ? "/api/graphql" : `${GRAPHQL_API_URL}/api/graphql`;

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: CREATE_REQUEST_MUTATION,
        variables: { input },
      }),
    });

    if (!response.ok) {
      throw new Error("Error submitting form");
    }

    const result = await response.json();

    if (result.errors) {
      throw new Error(result.errors[0].message || "Error submitting form");
    }

    // Send email after successful form submission
    const emailResponse = await fetch('/api2/sendMail', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ input }),
    });


    if (!emailResponse.ok) {
      const emailError = await emailResponse.json();
      console.error('Error sending email:', emailError);
      throw new Error('Failed to send email');
    }

    return result.data.createRequest;
  } catch (error) {
    console.error("Error submitting form:", error);
    throw new Error("Failed to submit form");
  }
}
