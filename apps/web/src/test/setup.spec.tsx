import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'

const HelloWorld = () => <h1>Hello World</h1>

describe('Test setup verification', () => {
  it('renders without crashing', () => {
    render(<HelloWorld />)
    expect(screen.getByRole('heading')).toHaveTextContent('Hello World')
  })
})
