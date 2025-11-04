export default function Footer(){
    let date = new Date();
    let year = date.getFullYear();
    return(
    <>
    <footer>
        <p>&copy; {year} Veer's Development Company</p>
    </footer>
    </>);
}