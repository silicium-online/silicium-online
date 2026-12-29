// Exchanges files with the user's computer

export function chooseFiles(action: (files: File[]) => void, { multiple = true, accept = '' } = {}) {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = multiple;
    input.accept = accept;
    input.onchange = () => action([...input.files ?? []]);
    input.click();
}

export function saveFile(name: string, data: Blob) {
    const url = URL.createObjectURL(data);
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
}
