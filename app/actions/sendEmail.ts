'use server'

import { transporter } from '../lib/nodemailer'

interface EmailData {
  name: string
  email: string
  message: string
  turnstileToken: string
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmailData(data: EmailData) {
  const { name, email, message, turnstileToken } = data;

  if (!name || typeof name !== 'string' || name.trim().length === 0 || name.length > 100) {
    throw new Error('Invalid name');
  }

  if (!email || typeof email !== 'string' || !emailRegex.test(email) || email.length > 255) {
    throw new Error('Invalid email');
  }

  if (!message || typeof message !== 'string' || message.trim().length === 0 || message.length > 5000) {
    throw new Error('Invalid message');
  }

  if (!turnstileToken || typeof turnstileToken !== 'string' || turnstileToken.length === 0) {
    throw new Error('Invalid Turnstile token');
  }

  // Sanitize name to prevent header injection
  const sanitizedName = name.replace(/[\r\n]/g, ' ').trim();

  return {
    name: sanitizedName,
    email: email.trim(),
    message: message.trim(),
    turnstileToken,
  };
}

export async function sendEmail(data: EmailData) {
  const { name, email, message, turnstileToken } = validateEmailData(data);

  // Verify Turnstile token
  const turnstileResponse = await fetch(
    'https://challenges.cloudflare.com/turnstile/v0/siteverify',
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        secret: process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY,
        response: turnstileToken,
      }),
    }
  )

  const turnstileData = await turnstileResponse.json()

  if (!turnstileData.success) {
    throw new Error('Turnstile verification failed')
  }

  // Send email
  await new Promise((resolve, reject) => {
    setTimeout(async () => {
      try {
        await transporter.sendMail({
          from: process.env.EMAIL_FROM,
          to: process.env.EMAIL_TO,
          subject: `New message from ${name}`,
          text: `
            Name: ${name}
            Email: ${email}
            Message: ${message}
          `,
        })
        resolve(true)
      } catch (error) {
        reject(error)
      }
    }, 100) // 2-second delay
  })

  return { success: true }
}
