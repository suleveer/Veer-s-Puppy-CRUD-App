import { useState } from 'react'
import './App.css'
import Header from './components/header.jsx'
import Footer from './components/footer.jsx'
import Puppies from './components/content.jsx'

function App() {
  return(
    <>
      <Header />
      <Puppies />
      <Footer />
    </>
  )
       
}

export default App
