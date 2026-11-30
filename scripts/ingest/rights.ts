/**
 * XMP packet embedded in every rendition: copyright, plus the IPTC PLUS
 * "Data Mining: Prohibited" field that says no TDM, datasets or AI training.
 */
export function rightsXmp(holder: string, year: string): string {
	const name = holder.replace(/[<>&"]/g, '');
	return `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about=""
 xmlns:dc="http://purl.org/dc/elements/1.1/"
 xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/"
 xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/">
 <dc:rights><rdf:Alt><rdf:li xml:lang="x-default">© ${year} ${name}. All rights reserved.</rdf:li></rdf:Alt></dc:rights>
 <xmpRights:Marked>True</xmpRights:Marked>
 <plus:DataMining>http://ns.useplus.org/ldf/vocab/DMI-PROHIBITED</plus:DataMining>
 <plus:OtherConstraints><rdf:Alt><rdf:li xml:lang="x-default">No text and data mining, dataset creation, or AI/ML training.</rdf:li></rdf:Alt></plus:OtherConstraints>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;
}
